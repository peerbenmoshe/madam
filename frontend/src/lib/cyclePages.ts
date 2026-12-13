// Cycle view's pages (docs/tech-stack.md §8, docs/design-brief.md §6.1):
// GET /api/cycles turned into what ‹ and › walk through. Plain functions
// with no browser and no network, tested in cyclePages.test.mjs.
//
// Every date from her first day to today is on exactly one page: the known
// cycles follow each other without a hole, and at most one stretch comes
// before them (docs/fam-rules.md §5.4). So "the page holding this day"
// answers everything: what an address shows, where a step of the popup
// goes, and where a start that moved left her.

import { addDays, daysBetween } from "./date.ts";
import { MAX_DAYS, type GraphWindow } from "./graph.ts";

// ---- what travels from the server: GET /api/cycles ----
// (backend/internal/api/cycles.go). An open end is null: the server doesn't
// know her today.

// The statistics over completed cycles (docs/fam-rules.md §8). The average
// is in whole tenths of a day, rounded once by the server: 283 is 28.3.
export type Stats = {
  count: number;
  average_tenths: number;
  shortest: number;
  longest: number;
  latest: number;
};

export type CycleList = {
  // The days before the first known start: the unknown-start cycle, or no
  // cycle at all.
  before: {
    kind: "unknown" | "outside";
    from: string;
    to: string | null;
  } | null;
  // Every cycle with a known start, oldest first.
  cycles: {
    number: number;
    start: string;
    end: string | null;
    length: number | null;
  }[];
  // null with no completed cycle. Only the Cycles screen reads it.
  stats: Stats | null;
};

// ---- the pages ----

export type CyclePage = {
  // The days the graph shows: at most 90 (docs/fam-rules.md §9.1).
  window: GraphWindow;
  // The same three kinds as each of its days' cycle.kind.
  kind: "in_cycle" | "unknown" | "outside";
  // The cycle's number; null outside "in_cycle".
  number: number | null;
  // A later start ends this cycle, or this stretch before the first one.
  // False for the current cycle, every part of it.
  ended: boolean;
  // This page runs up to today: the last page and no other.
  open: boolean;
  // Which days of a cycle over 90 days long this page shows, counted from
  // its first; null when the page holds the whole cycle.
  part: { from: number; to: number } | null;
};

// pagesOf is every page, oldest first, and never empty: with no cycle and
// no entry at all it is today alone, in no cycle.
export function pagesOf(list: CycleList, today: string): CyclePage[] {
  const stretches: {
    kind: CyclePage["kind"];
    number: number | null;
    from: string;
    to: string | null;
  }[] = [];
  if (list.before) {
    stretches.push({ ...list.before, number: null });
  }
  for (const c of list.cycles) {
    stretches.push({
      kind: "in_cycle",
      number: c.number,
      from: c.start,
      to: c.end,
    });
  }

  const pages = stretches.flatMap(({ kind, number, from, to }): CyclePage[] => {
    const open = to === null || to >= today;
    const last = open ? today : to;
    // None at all for a stretch that hasn't begun on this device: she saved
    // it, then flew west, and it ends (today) before it starts.
    const windows = inParts({ from, to: last });
    return windows.map((window, i) => ({
      window,
      kind,
      number,
      ended: to !== null,
      open: open && i === windows.length - 1,
      part:
        windows.length === 1
          ? null
          : {
              from: daysBetween(from, window.from) + 1,
              to: daysBetween(from, window.to) + 1,
            },
    }));
  });
  return pages.length > 0
    ? pages
    : [
        {
          window: { from: today, to: today },
          kind: "outside",
          number: null,
          ended: false,
          open: true,
          part: null,
        },
      ];
}

// inParts cuts a stretch into windows of at most 90 days, counted back from
// its last day, so the current cycle opens on its latest 90 days. Only the
// earliest can be shorter.
function inParts({ from, to }: GraphWindow): GraphWindow[] {
  const windows: GraphWindow[] = [];
  let end = to;
  while (end >= from) {
    const start = addDays(end, -(MAX_DAYS - 1));
    windows.unshift({ from: start > from ? start : from, to: end });
    end = addDays(start, -1);
  }
  return windows;
}

// ---- which page is shown ----

// What Cycle view shows: the page, the date that names it in the address
// (its first day, or null for the last page, so that a saved address stays
// on the current cycle), and the popup's day.
export type ShownPage = {
  index: number;
  cycle: string | null;
  day: string | null;
};

function show(
  pages: readonly CyclePage[],
  index: number,
  day: string | null,
): ShownPage {
  const last = index === pages.length - 1;
  return { index, cycle: last ? null : pages[index].window.from, day };
}

// holding is the page with this day on it, or -1 for a day before every
// page or after today.
function holding(pages: readonly CyclePage[], day: string): number {
  return pages.findIndex((p) => day >= p.window.from && day <= p.window.to);
}

// shownPage reads an address: the page holding the popup's day when it is
// open, else the one holding the named date, else the last. A date before
// every page is the first page, and a popup day there is no popup (her
// first entry was deleted).
export function shownPage(
  pages: readonly CyclePage[],
  address: { cycle: string | null; day: string | null },
): ShownPage {
  const { cycle, day } = address;
  if (day !== null) {
    const index = holding(pages, day);
    if (index >= 0) {
      return show(pages, index, day);
    }
  }
  if (cycle === null) {
    return show(pages, pages.length - 1, null);
  }
  if (cycle < pages[0].window.from) {
    return show(pages, 0, null);
  }
  const index = holding(pages, cycle);
  return show(pages, index >= 0 ? index : pages.length - 1, null);
}

// turnPage is the page after ‹ or ›, with no popup; null at either end,
// where the arrow is off.
export function turnPage(
  pages: readonly CyclePage[],
  index: number,
  direction: -1 | 1,
): ShownPage | null {
  const next = index + direction;
  return next >= 0 && next < pages.length ? show(pages, next, null) : null;
}

// ---- the day popup's steps (docs/design-brief.md §6.2) ----

// canStep: there is a day before or after this one on some page.
export function canStep(
  pages: readonly CyclePage[],
  day: string,
  direction: -1 | 1,
): boolean {
  return holding(pages, addDays(day, direction)) >= 0;
}

// stepInPages is the popup after ‹ or ›: the next calendar day, and the
// page holding it, which is another cycle's past the edge (AC-22). null
// where the arrow is off.
export function stepInPages(
  pages: readonly CyclePage[],
  day: string,
  direction: -1 | 1,
): ShownPage | null {
  const next = addDays(day, direction);
  const index = holding(pages, next);
  return index >= 0 ? show(pages, index, next) : null;
}
