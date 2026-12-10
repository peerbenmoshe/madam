import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { formatDateLong } from "../lib/date.ts";
import { swipeStep, type Range, type RangeDay } from "../lib/graph.ts";
import {
  AT,
  BLEEDING,
  CLOSE,
  DISTURBED_NOTE,
  LOADING,
  MEASURED,
  NEXT_DAY,
  NOTES,
  PREVIOUS_DAY,
  SECRETION,
  SHOW_DAY,
  TIMING,
  actionText,
  bleedingText,
  disturbanceText,
  estimateText,
  noReadingText,
  popupCycleLine,
  secretionText,
  startNote,
  temperatureText,
  timingText,
  unitSymbol,
} from "../lib/graphText.ts";
import { formatTemperature } from "../lib/temperature.ts";
import { Button } from "./Button.tsx";
import { StartMark } from "./GraphLegend.tsx";
import { Earlier, IconButton, Later } from "./IconButton.tsx";
import { FormError } from "./Screen.tsx";

// The day popup (docs/design-brief.md §6.2): one day from the graph's
// answer, shown and never edited. Editing is the day screen's, which
// "Show day" opens. It steps one calendar day with ‹ ›, ← → or a swipe.
//
// A bottom sheet of one fixed height, so the arrows and buttons never move
// while stepping. Its top (the date, a cycle start, the temperature) and
// its bottom (the actions) are locked, and the details between them
// scroll.
//
// It is the browser's own modal <dialog>, opened with showModal(): the
// page behind it is inert, so Tab stays inside and a screen reader knows
// it is a dialog. The dialog fills the screen as the scrim, and the sheet
// is the box inside it. It never closes itself: Close, Escape, a tap on
// the scrim and a phone's Back all ask the home screen, which goes back in
// the history (docs/tech-stack.md §8). The address holds the open day.

type Props = {
  // The day it is open on, "YYYY-MM-DD".
  date: string;
  // That day from the graph's answer; null while the window holding it is
  // read, after a step past the graph's edge.
  day: RangeDay | null;
  unit: Range["unit"];
  // Why the window couldn't be read, in words; null otherwise.
  problem: string | null;
  canEarlier: boolean;
  canLater: boolean;
  onStep: (direction: -1 | 1) => void;
  // "Show day" or "Add entry": the day screen.
  onShow: () => void;
  onClose: () => void;
};

export function DaySheet({
  date,
  day,
  unit,
  problem,
  canEarlier,
  canLater,
  onStep,
  onShow,
  onClose,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // Open as a modal on mount, and hold the focus on the dialog itself, so
  // a screen reader says its name (the date). Removing it from the page
  // closes it, so there is nothing to undo.
  useLayoutEffect(() => {
    const d = dialog.current;
    if (d && !d.open) {
      d.showModal();
      d.focus();
    }
  }, []);

  // A step that turns an arrow off takes the focus from it: give it back
  // to the dialog, or ← → would stop working.
  useEffect(() => {
    const d = dialog.current;
    if (d && !d.contains(document.activeElement)) {
      d.focus();
    }
  }, [date]);

  // A swipe starts on the sheet; a tap on the scrim must start there too,
  // or a drag out of the sheet would close it.
  const swipeFrom = useRef<{ x: number; y: number } | null>(null);
  const downOnScrim = useRef(false);

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-labelledby={titleId}
      // Escape (and a phone's Back, in browsers that send it here).
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // The browser closed it without asking (a second Escape too soon).
      // Not when it is open again: under StrictMode the effect above runs
      // twice, and the first run's close arrives after the second's open.
      onClose={() => {
        if (!dialog.current?.open) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          onStep(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
      onPointerDown={(event) => {
        downOnScrim.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (downOnScrim.current && event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="bg-ink/42 text-ink fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none items-end justify-center p-0 outline-none backdrop:bg-transparent open:flex"
    >
      <div
        onPointerDown={(event) => {
          swipeFrom.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={(event) => {
          const from = swipeFrom.current;
          swipeFrom.current = null;
          const step =
            from && swipeStep(event.clientX - from.x, event.clientY - from.y);
          if (step) onStep(step);
        }}
        onPointerCancel={() => {
          swipeFrom.current = null;
        }}
        className="bg-surface animate-rise flex h-[min(88%,max(56%,440px))] w-full max-w-md touch-pan-y flex-col overflow-hidden rounded-t-[26px] px-4 pt-2.5 pb-[calc(20px+env(safe-area-inset-bottom,0px))]"
      >
        <div className="grid flex-none gap-3 pb-3">
          <div
            aria-hidden="true"
            className="bg-rule h-[5px] w-10 justify-self-center rounded-[3px]"
          />
          <div className="grid grid-cols-[42px_minmax(0,1fr)_42px] items-center gap-2 text-center">
            <IconButton
              aria-label={PREVIOUS_DAY}
              disabled={!canEarlier}
              onClick={() => onStep(-1)}
            >
              <Earlier />
            </IconButton>
            <div>
              <h2
                id={titleId}
                // One line for every weekday, so stepping never moves the
                // arrows: "Wednesday 09/12/2026" fits 360px at this size,
                // not at the mock's 1.25rem.
                className="text-lg leading-tight font-extrabold whitespace-nowrap tabular-nums"
              >
                {formatDateLong(date)}
              </h2>
              {/* Its height is kept while the day is read. */}
              <p className="text-muted mt-1 min-h-6">
                {day && popupCycleLine(day)}
              </p>
            </div>
            <IconButton
              aria-label={NEXT_DAY}
              disabled={!canLater}
              onClick={() => onStep(1)}
            >
              <Later />
            </IconButton>
          </div>
          {day && <Start day={day} />}
          {/* The temperature's place keeps its height on every day. */}
          <div className="min-h-[5.75rem]">
            {day ? (
              <Reading day={day} unit={unit} />
            ) : problem ? (
              <FormError>{problem}</FormError>
            ) : (
              <p className="text-muted py-1.5">{LOADING}</p>
            )}
          </div>
        </div>

        {/* touch-action isn't inherited: without pan-y here too, a
            sideways swipe over the details is the browser's, not ours.
            A phone's scrollbar is drawn over the content, so the box
            reaches into the sheet's margin and the bar runs there. */}
        <div className="scroll-shadows -mr-3 grid min-h-0 flex-1 touch-pan-y content-start gap-3 overflow-y-auto overscroll-contain pr-3 pb-3">
          {day && <Details day={day} unit={unit} />}
        </div>

        <div className="border-rule grid flex-none grid-cols-[1fr_auto] items-center gap-2.5 border-t pt-3">
          <Button size="regular" disabled={day === null} onClick={onShow}>
            {day ? actionText(day) : SHOW_DAY}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            {CLOSE}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

function Start({ day }: { day: RangeDay }) {
  const note = startNote(day);
  if (note === null) {
    return null;
  }
  return (
    <p className="bg-blush flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold">
      <StartMark />
      <span>{note}</span>
    </p>
  );
}

function Reading({ day, unit }: { day: RangeDay; unit: Range["unit"] }) {
  const reading = day.entry?.reading;
  if (!reading) {
    return <p className="text-muted py-1.5">{noReadingText(day)}</p>;
  }
  const estimate = estimateText(reading, day.fixed_time, unit);
  return (
    <div>
      <p
        data-popup-value=""
        className="flex items-baseline gap-1.5 text-[2.75rem] leading-none font-extrabold tracking-[-0.02em] tabular-nums"
      >
        {formatTemperature(reading.value)}
        <span className="text-muted text-xl font-medium tracking-normal">
          {unitSymbol(unit)}
        </span>
      </p>
      {estimate && <p className="text-muted mt-1.5 text-sm">{estimate}</p>}
    </div>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{name}</dt>
      <dd className="text-right font-bold tabular-nums">{children}</dd>
    </div>
  );
}

// The scrolling middle: Measured, At and Timing for a reading, then
// Bleeding, Secretion, the disturbances and the notes. Nothing on a day
// without an entry.
function Details({ day, unit }: { day: RangeDay; unit: Range["unit"] }) {
  const entry = day.entry;
  if (entry === null) {
    return null;
  }
  const reading = entry.reading;
  const timing = reading && timingText(reading);
  const notes = entry.notes?.trim();
  return (
    <>
      <dl className="border-rule grid gap-2 border-y py-3 text-sm">
        {reading && (
          <>
            <Fact name={MEASURED}>{temperatureText(reading.raw, unit)}</Fact>
            <Fact name={AT}>{reading.measured_at}</Fact>
            {/* Only when rounding changed the value (§6.2). */}
            {timing && (
              <Fact name={TIMING}>
                <span className="bg-blush border-berry text-berry inline-block rounded-full border-[1.5px] px-2.5 py-px text-xs font-bold">
                  {timing}
                </span>
              </Fact>
            )}
          </>
        )}
        <Fact name={BLEEDING}>{bleedingText(entry.bleeding)}</Fact>
        {entry.secretion_category && (
          <Fact name={SECRETION}>
            {secretionText(entry.secretion_category)}
          </Fact>
        )}
      </dl>
      {entry.disturbances.length > 0 && (
        <div className="grid gap-1.5">
          <ul className="flex flex-wrap gap-1.5">
            {entry.disturbances.map((tag) => (
              <li
                key={tag}
                className="border-ink rounded-full border-[1.5px] px-[11px] py-[3px] text-sm font-medium"
              >
                {disturbanceText(tag)}
              </li>
            ))}
          </ul>
          {entry.disturbed && (
            <p className="text-muted text-sm">{DISTURBED_NOTE}</p>
          )}
        </div>
      )}
      {notes && (
        <div className="grid gap-1">
          <h3 className="text-muted text-sm">{NOTES}</h3>
          <p className="text-sm wrap-anywhere whitespace-pre-wrap">{notes}</p>
        </div>
      )}
    </>
  );
}
