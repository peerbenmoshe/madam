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
import { ApiError, fetchDay, fetchDays } from "../lib/api.ts";
import { formatDateLong } from "../lib/date.ts";
import type { Day } from "../lib/dayText.ts";
import {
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
  EARLIER,
  FROM,
  LATER,
  LEGEND_BUTTON,
  LOADING,
  LOG_OUT,
  PRESETS_LABEL,
  RETRY,
  TO,
  UP_TO_90,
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

export function HomePage({ today, onNotOnboarded }: Props) {
  const search = useSearch();
  // What the address names: the window, and the popup's day or null.
  const shown: GraphAddress = useMemo(() => {
    const read = graphOfAddress(search, today);
    // Until this screen draws Cycle view (Slice 7, PR 7), its address is
    // the Dates graph.
    return read.view === "cycle" ? graphOfAddress("", today) : read;
  }, [search, today]);
  const { window: w, custom } = shown;
  // A new address in place of this one. The entry keeps what it says
  // about coming from the graph, so closing the popup still goes back.
  const replace = (address: GraphAddress) =>
    navigate(graphPath(address, today), {
      replace: true,
      fromGraph: cameFromGraph(),
    });
  const go = (window: GraphWindow, isCustom: boolean) =>
    replace({ ...shown, window, custom: isCustom, day: null });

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
  const [graph, setGraph] = useState<Graph>({ state: "loading" });
  // Her first entry, from the last answer: ‹ stops there.
  const [firstEntry, setFirstEntry] = useState<string | null>(null);
  useEffect(() => {
    // Ignore an answer that arrives after the window has changed.
    let current = true;
    fetchDays({ from: w.from, to: w.to }).then(
      (range) => {
        if (!current) return;
        setGraph({ state: "ready", range });
        setFirstEntry(range.first_entry);
      },
      (error: unknown) => {
        if (!current) return;
        const failure = graphFailure(
          error instanceof ApiError ? error : { status: -1 },
        );
        if (failure.kind === "notOnboarded") {
          onNotOnboarded();
        } else {
          setGraph({ state: "failed", message: failure.message });
        }
      },
    );
    return () => {
      current = false;
    };
  }, [w.from, w.to, readAgain, attempt, onNotOnboarded]);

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
    const next = stepDay(w, shown.day, direction, today, firstEntry);
    if (next !== null)
      replace({ ...shown, window: next.window, day: next.day });
  };
  // Back to the graph without it: the entry under it when it was opened
  // here, or else this address without its day.
  const closePopup = () => leave(graphPath({ ...shown, day: null }, today));

  // The chart, when what was read is this window; the last one stays up
  // while the same window is read again.
  const range =
    graph.state === "ready" &&
    graph.range.from === w.from &&
    graph.range.to === w.to
      ? graph.range
      : null;
  const limits = customLimits(w, today, firstEntry);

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
          <LegendRow
            showRaw={showRaw}
            onShowRaw={setShowRaw}
            fixedTime={
              knownToday?.fixed_time ?? range?.days.at(-1)?.fixed_time ?? null
            }
          />
          <div className="mt-2.5">
            <SegmentedControl
              label={PRESETS_LABEL}
              options={RANGE_OPTIONS}
              value={custom ? CUSTOM_VALUE : String(windowDays(w))}
              onChange={(value) =>
                value === CUSTOM_VALUE
                  ? go(w, true)
                  : go(withPreset(w, Number(value), today, firstEntry), false)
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
                onChange={(from) => from && go({ from, to: w.to }, true)}
              />
              <DateBox
                label={TO}
                value={w.to}
                min={limits.to.min}
                max={limits.to.max}
                onChange={(to) => to && go({ from: w.from, to }, true)}
              />
              <p className="text-muted col-span-2 text-xs">{UP_TO_90}</p>
            </div>
          )}
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <IconButton
              aria-label={EARLIER}
              disabled={!canPageEarlier(w, firstEntry)}
              onClick={() => go(page(w, -1, today, firstEntry), custom)}
            >
              <Earlier />
            </IconButton>
            <p className="text-center text-[0.9375rem] leading-tight font-bold tabular-nums">
              {windowTitle(w)}
              <small className="text-muted block text-xs font-normal">
                {windowLength(w)}
              </small>
            </p>
            <IconButton
              aria-label={LATER}
              disabled={!canPageLater(w, today)}
              onClick={() => go(page(w, 1, today, firstEntry), custom)}
            >
              <Later />
            </IconButton>
          </div>
        </div>
        <div className="mt-2">
          {range !== null ? (
            <Chart
              range={range}
              today={today}
              showRaw={showRaw}
              selected={shown.day}
              onOpen={openPopup}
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
              {graph.state === "failed" ? (
                <div className="grid justify-items-center gap-3">
                  <FormError>{graph.message}</FormError>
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
          problem={graph.state === "failed" ? graph.message : null}
          canEarlier={canStepEarlier(shown.day, firstEntry)}
          canLater={canStepLater(shown.day, today)}
          onStep={step}
          onShow={() => shown.day && openDay(shown.day)}
          onClose={closePopup}
        />
      )}
    </main>
  );
}

// The controls' first row: ⓘ at its right, which opens the legend under
// it. Escape or a tap anywhere else closes it. Slice 7's Dates/Cycle
// toggle joins it at the left (docs/design-brief.md §6.1); the presets
// have their own row below, as there, because the two don't fit side by
// side at 360px.
function LegendRow({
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
    <div ref={box} className="relative flex justify-end">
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
