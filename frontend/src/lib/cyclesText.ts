// The Cycles screen's words (docs/design-brief.md §6.4, docs/fam-rules.md
// §8), from the approved mock (docs/design/mock.html) except where a
// comment says otherwise. Plain functions with no browser and no network,
// tested in cyclesText.test.mjs. Every number is the server's or
// cycleList.ts's; these only word them.

import type { CycleRow, Current } from "./cycleList.ts";
import type { Stats } from "./cyclePages.ts";
import { formatDate, formatDateLong } from "./date.ts";

// The home screen's link, and the way back from this screen.
export const CYCLES = "Cycles";
export const GRAPH = "Graph";

// ---- the title ----

// "Cycle 4, day 8", "Cycle ? (start unknown)", or "No cycle yet".
export function currentTitle(current: Current): string {
  switch (current.kind) {
    case "in_cycle":
      return `Cycle ${current.number}, day ${current.day}`;
    case "unknown":
      return "Cycle ? (start unknown)";
    case "none":
      return "No cycle yet";
  }
}

// "Started Sunday 01/11/2026.", under a known cycle only.
export function startedLine(current: Current): string | null {
  return current.kind === "in_cycle"
    ? `Started ${formatDateLong(current.start)}.`
    : null;
}

// ---- the statistics ----

export const CYCLE_LENGTH = "Cycle length";
export const AVERAGE = "Average";
export const SHORTEST = "Shortest";
export const LONGEST = "Longest";
export const LATEST = "Latest";

// averageText(283) is "28.3": the server rounded it, the page only places
// the decimal point (docs/fam-rules.md §8).
export function averageText(tenths: number): string {
  return `${Math.floor(tenths / 10)}.${tenths % 10}`;
}

// The note shown once under the four numbers, or alone without them.
export function statsNote(stats: Stats | null): string {
  if (stats === null) {
    return "Not enough data yet. Stats appear once a cycle has ended.";
  }
  const cycles =
    stats.count === 1 ? "1 completed cycle" : `${stats.count} completed cycles`;
  return `In days, based on ${cycles}. The current cycle counts once it ends.`;
}

// ---- every cycle: the chart and the list ----

export const EVERY_CYCLE = "Every cycle";
// The bar chart is one image to a screen reader: the list under it says
// every number (docs/design-brief.md §6.4).
export const BARS_LABEL = "Cycle lengths, oldest first";
export const ONGOING = "ongoing";

// "28", or "150": a bar's value.
export function barValue(days: number): string {
  return String(days);
}

// "Cycle 3", or "Cycle ?".
export function rowName(row: CycleRow): string {
  return row.kind === "in_cycle" ? `Cycle ${row.number}` : "Cycle ?";
}

// "04/10/2026 to 31/10/2026", "01/11/2026 to today", or for the
// unknown-start cycle "Start unknown, to 07/08/2026".
export function rowDates(row: CycleRow): string {
  const end = row.end === null ? "today" : formatDate(row.end);
  return row.kind === "in_cycle"
    ? `${formatDate(row.start)} to ${end}`
    : `Start unknown, to ${end}`;
}

// "28 days", "8 days so far", or "Length unknown". One day is "1 day".
export function rowLength(row: CycleRow): string {
  if (row.kind === "unknown") {
    return "Length unknown";
  }
  const days = row.days === 1 ? "1 day" : `${row.days} days`;
  return row.ongoing ? `${days} so far` : days;
}
