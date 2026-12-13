// The Cycles screen's facts (docs/design-brief.md §6.4, docs/tech-stack.md
// §8): GET /api/cycles and the device's date turned into the current
// cycle, the list's rows and the bar chart's bars. Plain functions with no
// browser and no network, tested in cycleList.test.mjs. The statistics are
// the server's (cycles.go) and pass through untouched; the words are
// cyclesText.ts.
//
// The server never says "today" (an open end is null), so the page counts
// the current cycle's days from the device's date, as Cycle view does
// (cyclePages.ts).

import { daysBetween } from "./date.ts";
import type { CycleList } from "./cyclePages.ts";

// Where her cycles are today.
export type Current =
  // A cycle with a known start: "Cycle 4, day 8".
  | { kind: "in_cycle"; number: number; start: string; day: number }
  // The unknown-start cycle: "Cycle ? (start unknown)".
  | { kind: "unknown" }
  // No cycle at all: "No cycle yet".
  | { kind: "none" };

// One row of the list, newest first. `cycle` is the date Cycle view's
// address names for it (routes.ts), or null for the current cycle, which
// the address names by leaving it out.
export type CycleRow =
  | {
      kind: "in_cycle";
      number: number;
      start: string;
      // null while it is the current cycle: "to today".
      end: string | null;
      // Its length, or its days so far while it is the current one.
      days: number;
      ongoing: boolean;
      cycle: string | null;
    }
  | {
      kind: "unknown";
      // The day before the first start; null while no start ends it.
      end: string | null;
      cycle: string | null;
    };

// One bar of the chart, oldest first: every cycle with a known start.
export type Bar = { start: string; days: number; ongoing: boolean };

export type CyclesScreen = {
  current: Current;
  rows: CycleRow[];
  bars: Bar[];
};

// cyclesScreen reads the answer as of today. A start after today (she saved
// it, then flew west) hasn't begun on this device: it is left out, and the
// cycle before it is the current one, as in Cycle view.
export function cyclesScreen(list: CycleList, today: string): CyclesScreen {
  const begun = list.cycles.filter((c) => c.start <= today);
  const known = begun.map((c, i) => {
    const ongoing = i === begun.length - 1;
    return {
      number: c.number,
      start: c.start,
      end: ongoing ? null : c.end,
      days:
        ongoing || c.length === null
          ? daysBetween(c.start, today) + 1
          : c.length,
      ongoing,
    };
  });

  const rows: CycleRow[] = known.map((c) => ({
    kind: "in_cycle",
    ...c,
    cycle: c.ongoing ? null : c.start,
  }));
  // Days before a known first start are no cycle, so not a row
  // (docs/spec-v1.md §10); the unknown-start cycle is one.
  const { before } = list;
  if (before?.kind === "unknown") {
    const open = known.length === 0;
    rows.unshift({
      kind: "unknown",
      end: open ? null : before.to,
      cycle: open ? null : before.from,
    });
  }
  rows.reverse();

  const last = known.at(-1);
  const current: Current = last
    ? {
        kind: "in_cycle",
        number: last.number,
        start: last.start,
        day: last.days,
      }
    : before?.kind === "unknown"
      ? { kind: "unknown" }
      : { kind: "none" };

  return {
    current,
    rows,
    bars: known.map(({ start, days, ongoing }) => ({ start, days, ongoing })),
  };
}
