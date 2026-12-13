// The graph's arithmetic (docs/design-brief.md §6.1, docs/tech-stack.md §8):
// which days the window shows, how it pages, how dense the chart draws, what
// a tap opens, and the temperature axis. Plain functions with no browser and
// no network, tested in graph.test.mjs. The numbers are the approved mock's
// (docs/design/mock.html, renderChart).
//
// Dates are "YYYY-MM-DD" strings, which sort like the dates they name, so
// comparing two of them with < is comparing the dates.

import { EARLIEST_DATE, addDays, daysBetween } from "./date.ts";
import type {
  Bleeding,
  CycleDay,
  Disturbance,
  SecretionCategory,
} from "./dayText.ts";

// ---- what travels from the server: GET /api/days?from&to ----
// (backend/internal/api/days.go). Every number is worked out by the server;
// the page draws it.

// A reading in hundredths of the account's unit.
export type RangeReading = {
  // What she typed.
  raw: number;
  // What the graph plots: adjusted when the reading counts as adjusted.
  value: number;
  measured_at: string;
  adjusted: boolean;
  // Both null when not adjusted.
  timing: "early" | "late" | null;
  minutes_off: number | null;
};

export type RangeEntry = {
  // null: an entry without a temperature, a gap in the line (AC-13).
  reading: RangeReading | null;
  // A ring that the line steps over. Never true without a reading.
  disturbed: boolean;
  disturbances: Disturbance[];
  bleeding: Bleeding;
  secretion_category: SecretionCategory | null;
  notes: string | null;
};

export type RangeDay = {
  date: string;
  fixed_time: string;
  cycle: CycleDay;
  is_start: boolean;
  // null on a day without an entry.
  entry: RangeEntry | null;
};

export type Range = {
  from: string;
  to: string;
  unit: "celsius" | "fahrenheit";
  // Her earliest entry, or null with none: where ‹ stops.
  first_entry: string | null;
  // Every date from "from" to "to", in order.
  days: RangeDay[];
};

// ---- the window: which days are shown ----

// Both ends included.
export type GraphWindow = { from: string; to: string };

export const PRESETS = [7, 14, 30, 60, 90] as const;
export const DEFAULT_DAYS = 14;
// The longest window (docs/fam-rules.md §9.1); the server refuses more.
export const MAX_DAYS = 90;

export function windowDays(w: GraphWindow): number {
  return daysBetween(w.from, w.to) + 1;
}

// The window that ends on `to` and is `days` long.
function ending(to: string, days: number): GraphWindow {
  return { from: addDays(to, -(days - 1)), to };
}

// The window with no address: the last 14 days, ending today.
export function defaultWindow(today: string): GraphWindow {
  return ending(today, DEFAULT_DAYS);
}

// The mock's clampEnd: a window of `days` ending on `to`, moved later if it
// would start before her first entry, then earlier if it would end after
// today. Today wins: with fewer days of entries than the window is long,
// the window still ends today and starts before the first entry.
function clamped(
  to: string,
  days: number,
  today: string,
  firstEntry: string | null,
): GraphWindow {
  let end = to;
  if (firstEntry !== null && addDays(end, -(days - 1)) < firstEntry) {
    end = addDays(firstEntry, days - 1);
  }
  if (end > today) {
    end = today;
  }
  return ending(end, days);
}

// ‹ shows earlier days; off once the window starts at her first entry, and
// always with no entries at all.
export function canPageEarlier(
  w: GraphWindow,
  firstEntry: string | null,
): boolean {
  return firstEntry !== null && w.from > firstEntry;
}

// › shows later days; off once the window reaches today.
export function canPageLater(w: GraphWindow, today: string): boolean {
  return w.to < today;
}

// page moves the window by its own length, earlier (-1) or later (+1),
// clamped as above. The arrows are off where they would move nothing, but
// page is safe to call anyway.
export function page(
  w: GraphWindow,
  direction: -1 | 1,
  today: string,
  firstEntry: string | null,
): GraphWindow {
  const days = windowDays(w);
  return clamped(addDays(w.to, direction * days), days, today, firstEntry);
}

// withPreset is the window after choosing 7, 14, 30, 60 or 90 days: the
// same end, clamped the same way.
export function withPreset(
  w: GraphWindow,
  days: number,
  today: string,
  firstEntry: string | null,
): GraphWindow {
  return clamped(w.to, days, today, firstEntry);
}

// The date boxes' limits in Custom (AC-11): no end before the start, no
// more than 90 days, no future date, and no start before her first entry
// (or the app's floor with none). The boxes enforce them themselves,
// because a phone's picker ignores min and max (date.ts, dateRangeProblem).
export type CustomLimits = {
  from: { min: string; max: string };
  to: { min: string; max: string };
};

export function customLimits(
  w: GraphWindow,
  today: string,
  firstEntry: string | null,
): CustomLimits {
  const floor = firstEntry ?? EARLIEST_DATE;
  const longest = addDays(w.to, -(MAX_DAYS - 1));
  const furthest = addDays(w.from, MAX_DAYS - 1);
  return {
    from: { min: longest > floor ? longest : floor, max: w.to },
    to: { min: w.from, max: furthest < today ? furthest : today },
  };
}

// ---- the day popup: stepping one calendar day (design-brief.md §6.2) ----

// The popup's ‹: off on her first entry or before it, and always with no
// entries at all.
export function canStepEarlier(
  day: string,
  firstEntry: string | null,
): boolean {
  return firstEntry !== null && day > firstEntry;
}

// The popup's ›: off on today.
export function canStepLater(day: string, today: string): boolean {
  return day < today;
}

// stepDay is the popup after ‹ or › (or a swipe, or ← →): the next
// calendar day, empty or not, and the window that shows it. That is the
// same window while the day stays in it, else the window paged by its own
// length, as the graph's arrows page it. null where the arrow is off.
export function stepDay(
  w: GraphWindow,
  day: string,
  direction: -1 | 1,
  today: string,
  firstEntry: string | null,
): { window: GraphWindow; day: string } | null {
  const allowed =
    direction < 0 ? canStepEarlier(day, firstEntry) : canStepLater(day, today);
  if (!allowed) {
    return null;
  }
  const next = addDays(day, direction);
  if (next >= w.from && next <= w.to) {
    return { window: w, day: next };
  }
  const paged = page(w, direction, today, firstEntry);
  if (next >= paged.from && next <= paged.to) {
    return { window: paged, day: next };
  }
  // Only from a typed window that lies wholly before her first entry:
  // paging would jump to it. The window starts on the day instead.
  const days = windowDays(w);
  const end = addDays(next, days - 1);
  return { window: ending(end < today ? end : today, days), day: next };
}

// The mock's swipe: further sideways than this, in CSS pixels…
export const SWIPE_DISTANCE = 60;
// …and more than this many times the vertical movement.
export const SWIPE_RATIO = 1.5;

// swipeStep is the step a finger's movement over the popup asks for: to
// the left is the next day (like turning a page), to the right the day
// before, and anything else (a tap, a scroll, a short or diagonal drag)
// null.
export function swipeStep(dx: number, dy: number): -1 | 1 | null {
  if (
    Math.abs(dx) <= SWIPE_DISTANCE ||
    Math.abs(dx) <= Math.abs(dy) * SWIPE_RATIO
  ) {
    return null;
  }
  return dx < 0 ? 1 : -1;
}

// ---- density: how much the chart draws per column ----

// Below this many pixels per day the labels thin out and the secretion
// letters go.
export const FULL_COLUMN = 17;
// Thinned labels are at least this far apart, centre to centre.
export const LABEL_SPACING = 19;
// …and this far in the Day row once it has a three-digit day, 21px wide.
export const WIDE_LABEL_SPACING = 24;

export type Density = {
  // Every k-th label shows, counting back from the last day.
  every: number;
  // The secretion row's C, M and S.
  letters: boolean;
  // An off-scale marker's value, written by it.
  values: boolean;
  // The column lines on the chart paper.
  columnLines: boolean;
  // Radii in pixels: a reading's dot, and a raw reading's ghost. The
  // selected day's dot grows by SELECTED_GROWTH.
  dot: number;
  ghost: number;
};

export const SELECTED_GROWTH = 2;

// Cycle view never draws fewer columns than this (docs/design-brief.md
// §6.1): a cycle on day 1 would otherwise be one column as wide as the
// chart. It is the default Dates window's length, so a young cycle's
// columns are as wide as there.
export const MIN_CYCLE_COLUMNS = DEFAULT_DAYS;

// density is the mock's three steps, from the width of one day's column.
export function density(columnWidth: number): Density {
  const full = columnWidth >= FULL_COLUMN;
  const dot = full ? 5.5 : columnWidth >= 9 ? 4 : 2.6;
  return {
    every: full ? 1 : Math.ceil(LABEL_SPACING / columnWidth),
    letters: full,
    values: full,
    columnLines: columnWidth >= 7,
    dot,
    ghost: Math.round(dot * 0.62 * 100) / 100,
  };
}

// everyKth marks every k-th column, counting back from the last, so the
// newest day always has its label.
function everyKth(k: number, days: number): boolean[] {
  return Array.from({ length: days }, (_, i) => (days - 1 - i) % k === 0);
}

// dateLabels says which columns show their date.
export function dateLabels(days: number, columnWidth: number): boolean[] {
  return everyKth(density(columnWidth).every, days);
}

// What the Day row shows in one column.
export type CycleMark = "one" | "label" | null;

// cycleMarks is the Day row: day 1 of a cycle always gets its circle
// ("one"); any other day in a cycle, or "?" in the unknown-start cycle,
// shows its label where the dates do; a day outside every cycle is blank.
//
// When labels are thinned, a day-1 circle counts as a label: any other
// label closer to it than LABEL_SPACING is hidden, or the circle would
// cover it (measured in the rows spike at 90 days; Pe'er, 6 December
// 2026). At full width nothing is thinned and nothing overlaps.
//
// With a day of 100 or more in view the labels are thinned further, to
// WIDE_LABEL_SPACING, by whole steps of the dates', so each still has its
// date above it.
export function cycleMarks(
  cycles: readonly CycleDay[],
  columnWidth: number,
): CycleMark[] {
  const { every } = density(columnWidth);
  const wide = cycles.some((c) => c.kind === "in_cycle" && c.day >= 100);
  const step = wide
    ? every * Math.ceil(WIDE_LABEL_SPACING / (every * columnWidth))
    : every;
  const shown = everyKth(step, cycles.length);
  const isOne = (c: CycleDay) => c.kind === "in_cycle" && c.day === 1;
  const ones = cycles.flatMap((c, i) => (isOne(c) ? [i] : []));
  const thinned = step > 1;
  const nearOne = (i: number) =>
    ones.some((o) => Math.abs(i - o) * columnWidth < LABEL_SPACING);
  return cycles.map((c, i) => {
    if (isOne(c)) {
      return "one";
    }
    if (c.kind === "outside" || !shown[i] || (thinned && nearOne(i))) {
      return null;
    }
    return "label";
  });
}

// ---- taps ----

// dayForColumn is the date a tap on column i opens. From FULL_COLUMN
// pixels a day, or on a day with an entry, it is that column's own day.
// Narrower, an empty column opens the nearest day with a reading within
// max(2, ceil(N/14)) columns, the earlier one on a tie, or else its own
// day (docs/tech-stack.md §8, the mock's nearestReading).
export function dayForColumn(
  i: number,
  days: readonly RangeDay[],
  columnWidth: number,
): string {
  const own = days[i];
  if (columnWidth >= FULL_COLUMN || own.entry !== null) {
    return own.date;
  }
  const reach = Math.max(2, Math.ceil(days.length / 14));
  for (let d = 1; d <= reach; d++) {
    for (const j of [i - d, i + d]) {
      if (days[j]?.entry?.reading) {
        return days[j].date;
      }
    }
  }
  return own.date;
}

// ---- the temperature axis ----

// The axis, in hundredths of the account's unit: lo to hi, with a labelled
// line every `step` and a fine one every half step.
export type Axis = { lo: number; hi: number; step: number };

// At least 36.20–37.00 °C, as on her paper chart, and at most
// 35.80–37.50 (Pe'er, 7 December 2026: a fever stretched the axis and
// squeezed the normal range, where the shift is read). In °F, 97.2–98.6
// in steps of 0.2, and at most 96.4–99.6 (35.8 and 37.5 °C rounded
// outward): written in Slice 6 unseen, and looked at in Slice 9 at 14
// and 90 days with a fever (graph.mjs).
const AXES = {
  celsius: { lo: 3620, hi: 3700, step: 10, margin: 4, most: [3580, 3750] },
  fahrenheit: { lo: 9720, hi: 9860, step: 20, margin: 7, most: [9640, 9960] },
} as const;

// axisFor grows the axis a step at a time until every value in the window
// fits, with a small margin so no dot sits on the edge, up to its limit.
// Raw readings count even while hidden, so showing them never moves the
// axis (AC-15). A value beyond the limit is off the scale (offScale).
export function axisFor(days: readonly RangeDay[], unit: Range["unit"]): Axis {
  const { step, margin, most } = AXES[unit];
  let lo: number = AXES[unit].lo;
  let hi: number = AXES[unit].hi;
  for (const day of days) {
    const reading = day.entry?.reading;
    if (!reading) {
      continue;
    }
    for (const v of [reading.value, reading.raw]) {
      lo = Math.min(lo, Math.floor((v - margin) / step) * step);
      hi = Math.max(hi, Math.ceil((v + margin) / step) * step);
    }
  }
  return { lo: Math.max(lo, most[0]), hi: Math.min(hi, most[1]), step };
}

// offScale says whether a value lies outside the axis: then the chart
// draws a marker at that edge in place of a dot (docs/design-brief.md
// §6.1). A value on the edge itself is on the scale.
export function offScale(value: number, axis: Axis): "above" | "below" | null {
  if (value > axis.hi) {
    return "above";
  }
  if (value < axis.lo) {
    return "below";
  }
  return null;
}

// onScale is where a value is drawn: clamped to the axis, so the line
// runs to an off-scale marker's tip.
export function onScale(value: number, axis: Axis): number {
  return Math.min(Math.max(value, axis.lo), axis.hi);
}

// The room each temperature label needs, in pixels, for 11px text.
export const AXIS_LABEL_SPACING = 16;
// Labels go on every 1st, 2nd, 5th or 10th step, so they stay on round
// values: 0.1, 0.2, 0.5 or 1.0 °C.
const LABEL_STEPS = [1, 2, 5, 10];

// axisLabels is the values that carry a label on a plot `height` pixels
// tall. The axis grows to fit a fever (axisFor), and then a label on every
// step would overlap (measured on /design at 38.90 °C). The paper's lines
// stay on every step; only the labels thin.
export function axisLabels(axis: Axis, height: number): number[] {
  const steps = (axis.hi - axis.lo) / axis.step;
  const room = height / steps;
  const every =
    LABEL_STEPS.find((k) => k * room >= AXIS_LABEL_SPACING) ??
    LABEL_STEPS[LABEL_STEPS.length - 1];
  const out: number[] = [];
  for (let v = axis.lo; v <= axis.hi; v += axis.step) {
    if ((v / axis.step) % every === 0) {
      out.push(v);
    }
  }
  return out;
}
