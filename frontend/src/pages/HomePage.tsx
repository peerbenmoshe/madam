import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AppBar, NavLink } from "../components/AppBar.tsx";
import { Button } from "../components/Button.tsx";
import { CHART_HEIGHT, Chart } from "../components/Chart.tsx";
import { DateBox } from "../components/DateBox.tsx";
import { DaySheet } from "../components/DaySheet.tsx";
import { GraphLegend } from "../components/GraphLegend.tsx";
import { Earlier, IconButton, Info, Later } from "../components/IconButton.tsx";
import { FormError } from "../components/Screen.tsx";
import { SegmentedControl } from "../components/SegmentedControl.tsx";
import { ApiError, fetchCycles, fetchDay, fetchDays } from "../lib/api.ts";
import {
  canStep,
  pagesOf,
  shownPage,
  stepInPages,
  turnPage,
  type CycleList,
} from "../lib/cyclePages.ts";
import { formatDateLong } from "../lib/date.ts";
import type { Day } from "../lib/dayText.ts";
import {
  MIN_CYCLE_COLUMNS,
  PRESETS,
  canPageEarlier,
  canPageLater,
  canStepEarlier,
  canStepLater,
  customLimits,
  page,
  stepDay,
  windowDays,
  withPreset,
  type GraphWindow,
  type Range,
} from "../lib/graph.ts";
import {
  ADD_TODAY,
  CUSTOM,
  CYCLE,
  DATES,
  EARLIER,
  FROM,
  LATER,
  LEGEND_BUTTON,
  LOADING,
  LOG_OUT,
  NEXT_CYCLE,
  PRESETS_LABEL,
  PREVIOUS_CYCLE,
  RETRY,
  TO,
  UP_TO_90,
  VIEW_LABEL,
  cycleDates,
  cycleTitle,
  graphFailure,
  homeLine,
  todayButton,
  windowLength,
  windowTitle,
} from "../lib/graphText.ts";
import {
  cameFromGraph,
  correctAddress,
  leave,
  navigate,
  onBrowserMove,
  useSearch,
} from "../lib/router.ts";
import {
  HOME,
  dayPath,
  graphOfAddress,
  graphPath,
  type GraphAddress,
} from "../lib/routes.ts";
import { useShowRaw } from "../lib/showRaw.ts";
import { useLogOut } from "../lib/useLogOut.ts";

// The home screen: her temperatures over the window the address names
// (docs/design-brief.md §6.1, docs/tech-stack.md §8). The address is the
// state: the presets, Custom and ‹ › only write a new one (replacing, so
// Back doesn't walk through every page), and the page reads what it says.
//
// In Cycle view the window is a cycle's, and only the server knows where
// her cycles begin: they are read first (GET /api/cycles), made into pages
// (cyclePages.ts), and the address names one of those. The Dates window
// waits in the address meanwhile.
//
// The graph is read with one request per window (GET /api/days), again
// when the tab comes back into view, and again on every return from a day:
// the app shows the day screen instead of this one, so coming back mounts
// it fresh. The line under the title reads today on its own, because the
// window can be paged away from today.
//
// A tap opens the day popup (DaySheet), which the address holds too:
// opening it pushes, stepping replaces, and closing it goes back, so a
// phone's Back closes it. "Show day" pushes the day screen, which comes
// back here to the same address, popup open, read again.

type Props = {
  // The device's date (useToday).
  today: string;
  // The server says her setup is gone: the app reads her account again.
  onNotOnboarded: () => void;
};

type Graph =
  | { state: "loading" }
  | { state: "ready"; range: Range }
  | { state: "failed"; message: string };

const VIEW_OPTIONS = [
  { value: "dates", label: DATES },
  { value: "cycle", label: CYCLE },
] as const;
const CUSTOM_VALUE = "custom";
const RANGE_OPTIONS = [
  ...PRESETS.map((n) => ({ value: String(n), label: String(n) })),
  { value: CUSTOM_VALUE, label: CUSTOM },
];

// useReadAgain counts the times the tab came back into view.
function useReadAgain(): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const again = () => {
      if (document.visibilityState === "visible") {
        setCount((n) => n + 1);
      }
    };
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, []);
  return count;
}

// What a failed read of the graph or the cycles comes to: the message to
// show in the chart's place, or the app reading her account again.
function onReadFailure(
  error: unknown,
  show: (message: string) => void,
  onNotOnboarded: () => void,
) {
  const failure = graphFailure(
    error instanceof ApiError ? error : { status: -1 },
  );
  if (failure.kind === "notOnboarded") {
    onNotOnboarded();
  } else {
    show(failure.message);
  }
}

export function HomePage({ today, onNotOnboarded }: Props) {
  const search = useSearch();
  const address = useMemo(() => graphOfAddress(search, today), [search, today]);
  const { custom } = address;
  const inCycles = address.view === "cycle";

  // Her cycles as pages, and the one the address names: null in Dates view,
  // and in Cycle view until they are read.
  const [cycles, setCycles] = useState<CycleList | null>(null);
  const [cyclesProblem, setCyclesProblem] = useState<string | null>(null);
  const pages = useMemo(
    () => (inCycles && cycles !== null ? pagesOf(cycles, today) : null),
    [inCycles, cycles, today],
  );
  const place = useMemo(
    () => (pages === null ? null : shownPage(pages, address)),
    [pages, address],
  );

  // What the address names, as this page would write it: the view, its
  // window or cycle, and the popup's day or null.
  const shown: GraphAddress = useMemo(
    () =>
      place === null
        ? address
        : { ...address, cycle: place.cycle, day: place.day },
    [address, place],
  );
  const cyclePage = pages !== null && place ? pages[place.index] : null;
  // The days the graph shows, or null until the cycles are read.
  const w = inCycles ? (cyclePage?.window ?? null) : shown.window;
  // A new address in place of this one. The entry keeps what it says
  // about coming from the graph, so closing the popup still goes back.
  const replace = (address: GraphAddress) =>
    navigate(graphPath(address, today), {
      replace: true,
      fromGraph: cameFromGraph(),
    });
  const go = (window: GraphWindow, isCustom: boolean) =>
    replace({ ...shown, window, custom: isCustom, day: null });
  // Cycle opens the current cycle, whichever was last shown, and Dates the
  // window that waited in the address.
  const changeView = (view: GraphAddress["view"]) =>
    replace({ ...shown, view, cycle: null, day: null });
  const turn = (direction: -1 | 1) => {
    if (pages === null || place === null) return null;
    const next = turnPage(pages, place.index, direction);
    return next && (() => replace({ ...shown, cycle: next.cycle, day: null }));
  };
  const toPreviousCycle = turn(-1);
  const toNextCycle = turn(1);

  // The address bar says what is shown: an address the page couldn't use
  // becomes the one it shows instead.
  useEffect(() => {
    navigate(graphPath(shown, today), {
      replace: true,
      fromGraph: cameFromGraph(),
    });
  }, [shown, today]);

  // The popup's address while it is open, and the column to give the focus
  // back to once it closes.
  const popupAt = useRef<GraphAddress | null>(null);
  useEffect(() => {
    popupAt.current = shown.day !== null ? shown : null;
  }, [shown]);
  const [refocus, setRefocus] = useState<string | null>(null);
  // Closing goes back, to the window the popup was opened on. When its
  // steps paged the graph, the graph stays on the window they reached: the
  // address is corrected as it arrives, so the old window is never shown
  // or read.
  useEffect(() => {
    const onMove = () => {
      const was = popupAt.current;
      if (was === null || window.location.pathname !== HOME) return;
      if (graphOfAddress(window.location.search, today).day !== null) return;
      popupAt.current = null;
      setRefocus(was.day);
      correctAddress(graphPath({ ...was, day: null }, today));
    };
    return onBrowserMove(onMove);
  }, [today]);

  const readAgain = useReadAgain();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!inCycles) return;
    let current = true;
    fetchCycles().then(
      (list) => {
        if (!current) return;
        setCycles(list);
        setCyclesProblem(null);
      },
      (error: unknown) => {
        if (current) onReadFailure(error, setCyclesProblem, onNotOnboarded);
      },
    );
    return () => {
      current = false;
    };
  }, [inCycles, readAgain, attempt, onNotOnboarded]);

  const [graph, setGraph] = useState<Graph>({ state: "loading" });
  // Her first entry, from the last answer: ‹ stops there.
  const [firstEntry, setFirstEntry] = useState<string | null>(null);
  const from = w?.from;
  const to = w?.to;
  useEffect(() => {
    if (from === undefined || to === undefined) return;
    // Ignore an answer that arrives after the window has changed.
    let current = true;
    fetchDays({ from, to }).then(
      (range) => {
        if (!current) return;
        setGraph({ state: "ready", range });
        setFirstEntry(range.first_entry);
      },
      (error: unknown) => {
        if (!current) return;
        onReadFailure(
          error,
          (message) => setGraph({ state: "failed", message }),
          onNotOnboarded,
        );
      },
    );
    return () => {
      current = false;
    };
  }, [from, to, readAgain, attempt, onNotOnboarded]);

  const [todayDay, setTodayDay] = useState<Day | null>(null);
  useEffect(() => {
    let current = true;
    fetchDay(today).then(
      (day) => {
        if (current) setTodayDay(day);
      },
      (error: unknown) => {
        if (!current) return;
        if (error instanceof ApiError && error.code === "not_onboarded") {
          onNotOnboarded();
        }
        // Otherwise the line is left out: the graph says what went wrong.
      },
    );
    return () => {
      current = false;
    };
  }, [today, readAgain, attempt, onNotOnboarded]);
  const knownToday = todayDay?.date === today ? todayDay : null;

  const [showRaw, setShowRaw] = useShowRaw();
  const logOut = useLogOut();
  const openDay = (date: string) =>
    navigate(dayPath(date), { fromGraph: true });
  const openPopup = (date: string) =>
    navigate(graphPath({ ...shown, day: date }, today), { fromGraph: true });
  const step = (direction: -1 | 1) => {
    if (shown.day === null) return;
    if (inCycles) {
      const next = pages && stepInPages(pages, shown.day, direction);
      if (next) replace({ ...shown, cycle: next.cycle, day: next.day });
      return;
    }
    const next = stepDay(shown.window, shown.day, direction, today, firstEntry);
    if (next !== null)
      replace({ ...shown, window: next.window, day: next.day });
  };
  // Whether the popup's arrows lead anywhere. In Cycle view they go on into
  // the next cycle, from the first day of the first page to today.
  const canStepTo = (direction: -1 | 1): boolean => {
    if (shown.day === null) return false;
    if (inCycles) {
      return pages !== null && canStep(pages, shown.day, direction);
    }
    return direction === -1
      ? canStepEarlier(shown.day, firstEntry)
      : canStepLater(shown.day, today);
  };
  // Back to the graph without it: the entry under it when it was opened
  // here, or else this address without its day.
  const closePopup = () => leave(graphPath({ ...shown, day: null }, today));

  // Shown in the chart's place, and in the popup: what went wrong with the
  // last read of her days, or of her cycles.
  const problem =
    inCycles && cyclesProblem !== null
      ? cyclesProblem
      : graph.state === "failed"
        ? graph.message
        : null;
  // The chart, when what was read is this window; the last one stays up
  // while the same window is read again.
  const range =
    problem === null &&
    graph.state === "ready" &&
    graph.range.from === from &&
    graph.range.to === to
      ? graph.range
      : null;

  return (
    // At least a screen tall, so "Add today's entry" sits at the bottom
    // even when the page is shorter than the phone, where the toast clears
    // it (Toast.tsx), as the day screen's Save does.
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4">
      <AppBar>
        <NavLink disabled={logOut.busy} onClick={logOut.logOut}>
          {LOG_OUT}
        </NavLink>
      </AppBar>
      <div className="pt-2.5 pb-[18px]">
        <h1 className="text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.015em]">
          {formatDateLong(today)}
        </h1>
        {/* Its height is kept while today is read, so nothing jumps. */}
        <p className="text-muted mt-1 min-h-6">
          {knownToday && homeLine(knownToday)}
        </p>
        {logOut.problem && <FormError>{logOut.problem}</FormError>}
      </div>

      <section className="bg-sheet border-rule -mx-4 border-y pt-3 pb-2.5">
        <div className="px-4">
          <div className="flex items-center justify-between">
            <SegmentedControl
              label={VIEW_LABEL}
              options={VIEW_OPTIONS}
              value={shown.view}
              onChange={changeView}
            />
            <Legend
              showRaw={showRaw}
              onShowRaw={setShowRaw}
              fixedTime={
                knownToday?.fixed_time ?? range?.days.at(-1)?.fixed_time ?? null
              }
            />
          </div>
          {inCycles ? (
            // Empty between its arrows until the cycles are read; the
            // arrows keep its height.
            <PagingRow
              title={cyclePage && cycleTitle(cyclePage)}
              detail={cyclePage && cycleDates(cyclePage)}
              earlier={PREVIOUS_CYCLE}
              later={NEXT_CYCLE}
              onEarlier={toPreviousCycle}
              onLater={toNextCycle}
            />
          ) : (
            <DatesControls
              window={shown.window}
              custom={custom}
              today={today}
              firstEntry={firstEntry}
              onChange={go}
            />
          )}
        </div>
        <div className="mt-2">
          {range !== null ? (
            <Chart
              range={range}
              today={today}
              showRaw={showRaw}
              selected={shown.day}
              onOpen={openPopup}
              minColumns={inCycles ? MIN_CYCLE_COLUMNS : undefined}
              focusDate={refocus}
              onFocused={() => setRefocus(null)}
            />
          ) : (
            // The chart's own height, so the page doesn't jump when it
            // arrives.
            <div
              className="grid place-items-center gap-3 px-4"
              style={{ height: CHART_HEIGHT }}
            >
              {problem !== null ? (
                <div className="grid justify-items-center gap-3">
                  <FormError>{problem}</FormError>
                  <Button
                    variant="secondary"
                    onClick={() => setAttempt((n) => n + 1)}
                  >
                    {RETRY}
                  </Button>
                </div>
              ) : (
                <p className="text-muted">{LOADING}</p>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="min-h-6 flex-1" />
      <div className="bg-surface border-rule sticky bottom-0 z-10 border-t pt-3 pb-[calc(14px+env(safe-area-inset-bottom,0px))]">
        <Button onClick={() => openDay(today)}>
          {knownToday ? todayButton(knownToday) : ADD_TODAY}
        </Button>
      </div>

      {shown.day !== null && (
        <DaySheet
          date={shown.day}
          day={range?.days.find((d) => d.date === shown.day) ?? null}
          unit={range?.unit ?? "celsius"}
          problem={problem}
          canEarlier={canStepTo(-1)}
          canLater={canStepTo(1)}
          onStep={step}
          onShow={() => shown.day && openDay(shown.day)}
          onClose={closePopup}
        />
      )}
    </main>
  );
}

// ‹, what is shown, and ›. An arrow with nowhere to go is off.
function PagingRow({
  title,
  detail,
  earlier,
  later,
  onEarlier,
  onLater,
}: {
  title: string | null;
  // The smaller line under the title.
  detail: string | null;
  // The arrows' names, for a screen reader.
  earlier: string;
  later: string;
  onEarlier: (() => void) | null;
  onLater: (() => void) | null;
}) {
  return (
    <div className="mt-2.5 flex items-center justify-between gap-2">
      <IconButton
        aria-label={earlier}
        disabled={onEarlier === null}
        onClick={() => onEarlier?.()}
      >
        <Earlier />
      </IconButton>
      <p className="text-center text-[0.9375rem] leading-tight font-bold tabular-nums">
        {title}
        <small className="text-muted block text-xs font-normal">{detail}</small>
      </p>
      <IconButton
        aria-label={later}
        disabled={onLater === null}
        onClick={() => onLater?.()}
      >
        <Later />
      </IconButton>
    </div>
  );
}

// Dates view's controls: the presets, Custom's two dates, and ‹ ›. The
// presets have a row of their own, because they don't fit beside the
// toggle or ⓘ at 360px (docs/design-brief.md §6.1).
function DatesControls({
  window: w,
  custom,
  today,
  firstEntry,
  onChange,
}: {
  window: GraphWindow;
  custom: boolean;
  today: string;
  firstEntry: string | null;
  onChange: (window: GraphWindow, custom: boolean) => void;
}) {
  const limits = customLimits(w, today, firstEntry);
  return (
    <>
      <div className="mt-2.5">
        <SegmentedControl
          label={PRESETS_LABEL}
          options={RANGE_OPTIONS}
          value={custom ? CUSTOM_VALUE : String(windowDays(w))}
          onChange={(value) =>
            value === CUSTOM_VALUE
              ? onChange(w, true)
              : onChange(withPreset(w, Number(value), today, firstEntry), false)
          }
        />
      </div>
      {custom && (
        <div className="mt-2.5 grid grid-cols-2 items-start gap-2">
          <DateBox
            label={FROM}
            value={w.from}
            min={limits.from.min}
            max={limits.from.max}
            onChange={(from) => from && onChange({ from, to: w.to }, true)}
          />
          <DateBox
            label={TO}
            value={w.to}
            min={limits.to.min}
            max={limits.to.max}
            onChange={(to) => to && onChange({ from: w.from, to }, true)}
          />
          <p className="text-muted col-span-2 text-xs">{UP_TO_90}</p>
        </div>
      )}
      <PagingRow
        title={windowTitle(w)}
        detail={windowLength(w)}
        earlier={EARLIER}
        later={LATER}
        onEarlier={
          canPageEarlier(w, firstEntry)
            ? () => onChange(page(w, -1, today, firstEntry), custom)
            : null
        }
        onLater={
          canPageLater(w, today)
            ? () => onChange(page(w, 1, today, firstEntry), custom)
            : null
        }
      />
    </>
  );
}

// ⓘ, beside the Dates/Cycle toggle, which opens the legend under it.
// Escape or a tap anywhere else closes it.
function Legend({
  showRaw,
  onShowRaw,
  fixedTime,
}: {
  showRaw: boolean;
  onShowRaw: (on: boolean) => void;
  // Her measurement time on the window's last day, once read.
  fixedTime: string | null;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const legendId = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <IconButton
        aria-label={LEGEND_BUTTON}
        aria-expanded={open}
        aria-controls={legendId}
        onClick={() => setOpen((o) => !o)}
      >
        <Info />
      </IconButton>
      {open && (
        <div
          id={legendId}
          className="absolute top-full right-0 z-20 mt-2 w-[min(310px,calc(100vw-32px))] rounded-[18px] shadow-[0_18px_40px_-18px_rgba(43,23,38,0.4)]"
        >
          <GraphLegend
            fixedTime={fixedTime}
            showRaw={showRaw}
            onShowRaw={onShowRaw}
          />
        </div>
      )}
    </div>
  );
}
