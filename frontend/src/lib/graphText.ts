// The graph's words (docs/design-brief.md §6.1–§6.2): the home screen's
// line, the controls, the legend, the chart's labels for screen readers,
// and the day popup. Taken from the approved mock (docs/design/mock.html).
// Plain functions with no browser and no network, tested in
// graphText.test.mjs. Every number is the server's (GET /api/days); these
// only word them.

import { OFFLINE, SESSION_REFUSED, TRY_AGAIN } from "./authText.ts";
import type { CyclePage } from "./cyclePages.ts";
import { formatDate } from "./date.ts";
import {
  BLEEDING_OPTIONS,
  DISTURBANCE_OPTIONS,
  SECRETION_OPTIONS,
  cycleDayLine,
  cycleLine,
  type Bleeding,
  type CycleDay,
  type Day,
  type Disturbance,
  type SecretionCategory,
} from "./dayText.ts";
import type { GraphWindow, Range, RangeDay, RangeReading } from "./graph.ts";
import { windowDays } from "./graph.ts";
import { formatTemperature } from "./temperature.ts";

type Unit = Range["unit"];

export function unitSymbol(unit: Unit): string {
  return unit === "celsius" ? "°C" : "°F";
}

// "36.62 °C".
export function temperatureText(hundredths: number, unit: Unit): string {
  return `${formatTemperature(hundredths)} ${unitSymbol(unit)}`;
}

// ---- the home screen ----

export const LOG_OUT = "Log out";
export const LOADING = "Loading…";
export const RETRY = "Try again";
export const ADD_TODAY = "Add today's entry";
export const EDIT_TODAY = "Edit today's entry";

// todayButton is the sticky button's words: there is an entry today or not.
export function todayButton(today: Day): string {
  return today.entry === null ? ADD_TODAY : EDIT_TODAY;
}

// homeLine is the line under the title, from GET /api/days/{today}:
// "Cycle 4, day 8. Nothing logged yet today." The temperature is the one
// she typed this morning: the day answer has no adjusted value.
export function homeLine(today: Day): string {
  const cycle = cycleLine(today.cycle);
  const temperature = today.entry?.temperature;
  const second =
    today.entry === null
      ? "Nothing logged yet today."
      : temperature
        ? `This morning: ${temperatureText(temperature.hundredths, temperature.unit)}.`
        : "Today's entry has no temperature.";
  return cycle === null ? second : `${cycle}. ${second}`;
}

// ---- the controls ----

export const VIEW_LABEL = "Graph view";
export const DATES = "Dates";
export const CYCLE = "Cycle";
export const PREVIOUS_CYCLE = "Previous cycle";
export const NEXT_CYCLE = "Next cycle";
export const PRESETS_LABEL = "Range in days";
export const CUSTOM = "Custom";
export const FROM = "From";
export const TO = "To";
export const UP_TO_90 = "Up to 90 days.";
export const EARLIER = "Earlier days";
export const LATER = "Later days";

// "26/10/2026 to 08/11/2026".
export function windowTitle(w: GraphWindow): string {
  return `${formatDate(w.from)} to ${formatDate(w.to)}`;
}

// "14 days", or "1 day".
export function windowLength(w: GraphWindow): string {
  const days = windowDays(w);
  return days === 1 ? "1 day" : `${days} days`;
}

// Cycle view's title, over its dates (docs/design-brief.md §6.1's table):
// "Cycle 4", "Cycle 4, days 61 to 150" for a part of a long one, "Cycle ?
// (start unknown)", "Before cycle 1", or "No cycle yet" when no start
// follows.
export function cycleTitle(page: CyclePage): string {
  switch (page.kind) {
    case "in_cycle": {
      const name = `Cycle ${page.number}`;
      if (page.part === null) {
        return name;
      }
      const { from, to } = page.part;
      return from === to
        ? `${name}, day ${from}`
        : `${name}, days ${from} to ${to}`;
    }
    case "unknown":
      return "Cycle ? (start unknown)";
    case "outside":
      return page.ended ? "Before cycle 1" : "No cycle yet";
  }
}

// cycleDates is the line under it: "04/10/2026 to 31/10/2026", or "to
// today". The unknown-start cycle says only where it ends ("until
// 07/08/2026"): her first entry is not its start. A part of one says both,
// because they are the part's.
export function cycleDates(page: CyclePage): string {
  const end = page.open ? "today" : formatDate(page.window.to);
  return page.kind === "unknown" && page.part === null
    ? `until ${end}`
    : `${formatDate(page.window.from)} to ${end}`;
}

// ---- the legend ----

export const LEGEND_BUTTON = "What the marks mean";
export const LEGEND_ON = "On the graph";
export const LEGEND_UNDER = "Under the graph";
// fixedTime is her measurement time, "07:00": the mock's words with her
// own time in them. null before it has been read.
export function legendReading(fixedTime: string | null): string {
  return `Reading, adjusted to ${fixedTime ?? "your usual time"} when taken early or late`;
}
export const LEGEND_RING = "Disturbed reading. The line skips it";
export const LEGEND_OFF_SCALE = "Reading off the scale, such as a fever";
// The value written by an off-scale marker: a number only, like the
// axis's labels (the column's label for screen readers has the unit).
export function offScaleText(hundredths: number): string {
  return formatTemperature(hundredths);
}
export const LEGEND_GHOST = "Raw reading, before the time adjustment";
export const LEGEND_GAP = "No reading that day";
export const LEGEND_START = "A cycle starts";
export const LEGEND_BLEEDING = "Bleeding";
export const LEGEND_SPOTTING = "Spotting";
export const LEGEND_CLEAR = "Secretion: clear, stretchy";
export const LEGEND_MILKY = "Secretion: milky";
export const LEGEND_STICKY = "Secretion: sticky";
export const SHOW_RAW = "Show raw readings";

// ---- the chart ----

export const CHART_LABEL = "Temperature chart";
export const ROW_LABELS = ["Date", "Day", "Bleeding", "Secretion"] as const;

// The secretion row's letters, shown from 17px a column.
export const SECRETION_LETTERS = {
  clear_stretchy: "C",
  milky: "M",
  sticky: "S",
} as const satisfies Record<SecretionCategory, string>;

// The Day row's text for a column that shows a label: the cycle day, or
// "?" in the unknown-start cycle. Day 1 is drawn as a circle with "1".
export function cycleDayText(cycle: CycleDay): string {
  return cycle.kind === "in_cycle" ? String(cycle.day) : "?";
}

// columnLabel is what a screen reader says for a column (the mock's):
// "07/11/2026: 36.32 °C", ", disturbed" after a ring, or "07/11/2026: no
// reading".
export function columnLabel(day: RangeDay, unit: Unit): string {
  const reading = day.entry?.reading;
  if (!reading) {
    return `${formatDate(day.date)}: no reading`;
  }
  const ring = day.entry?.disturbed ? ", disturbed" : "";
  return `${formatDate(day.date)}: ${temperatureText(reading.value, unit)}${ring}`;
}

// graphFailure is the line shown when the range couldn't be read, or
// notOnboarded when the account has no setup yet (the app then shows
// onboarding).
export function graphFailure(failure: {
  status: number;
  code?: string;
}): { kind: "message"; message: string } | { kind: "notOnboarded" } {
  if (failure.status === 0) {
    return { kind: "message", message: OFFLINE };
  }
  if (failure.status === 401) {
    return { kind: "message", message: SESSION_REFUSED };
  }
  if (failure.code === "not_onboarded") {
    return { kind: "notOnboarded" };
  }
  // A refused range is a bug of the page's: it only asks for windows it
  // has checked. Nothing she can correct.
  return { kind: "message", message: TRY_AGAIN };
}

// ---- the day popup ----

export const PREVIOUS_DAY = "Previous day";
export const NEXT_DAY = "Next day";
export const SHOW_DAY = "Show day";
export const ADD_ENTRY = "Add entry";
export const CLOSE = "Close";
export const MEASURED = "Measured";
export const AT = "At";
export const TIMING = "Timing";
export const BLEEDING = "Bleeding";
export const SECRETION = "Secretion";
export const NOTES = "Notes";
export const DISTURBED_NOTE = "Disturbed, so the line skips this reading.";

// The cycle line under the popup's date, or null outside every cycle.
export function popupCycleLine(day: RangeDay): string | null {
  return cycleDayLine(day.cycle);
}

// "Cycle 4 starts on this day.", on a start day only.
export function startNote(day: RangeDay): string | null {
  if (!day.is_start || day.cycle.kind !== "in_cycle") {
    return null;
  }
  return `Cycle ${day.cycle.number} starts on this day.`;
}

// The popup's main line on a day without a temperature.
export function noReadingText(day: RangeDay): string {
  return day.entry === null
    ? "Nothing logged on this day."
    : "No temperature on this day.";
}

// "Estimate. Adjusted from 36.37 °C to your usual time, 07:00.", under an
// adjusted reading only.
export function estimateText(
  reading: RangeReading,
  fixedTime: string,
  unit: Unit,
): string | null {
  if (!reading.adjusted) {
    return null;
  }
  return `Estimate. Adjusted from ${temperatureText(reading.raw, unit)} to your usual time, ${fixedTime}.`;
}

// "45 min late" or "45 min early", for an adjusted reading only: the
// server sends the timing then and only then (docs/tech-stack.md §3).
export function timingText(reading: RangeReading): string | null {
  if (reading.timing === null || reading.minutes_off === null) {
    return null;
  }
  return `${reading.minutes_off} min ${reading.timing}`;
}

export function bleedingText(bleeding: Bleeding): string {
  return BLEEDING_OPTIONS.find((o) => o.value === bleeding)?.label ?? "";
}

export function secretionText(category: SecretionCategory): string {
  return SECRETION_OPTIONS.find((o) => o.value === category)?.label ?? "";
}

export function disturbanceText(tag: Disturbance): string {
  return DISTURBANCE_OPTIONS.find((o) => o.value === tag)?.label ?? tag;
}

export function actionText(day: RangeDay): string {
  return day.entry === null ? ADD_ENTRY : SHOW_DAY;
}
