// The addresses of the signed-in screens (docs/tech-stack.md §8). The
// address bar's path is the state (router.ts); this file knows what the
// paths mean.

import { EARLIEST_DATE, addDays, isDate } from "./date.ts";
import {
  DEFAULT_DAYS,
  MAX_DAYS,
  PRESETS,
  defaultWindow,
  windowDays,
  type GraphWindow,
} from "./graph.ts";

// The graph: the home screen.
export const HOME = "/";

// The Cycles screen (docs/design-brief.md §6.4).
export const CYCLES_PAGE = "/cycles";

// The Settings screen (docs/design-brief.md §6.5).
export const SETTINGS_PAGE = "/settings";

// A day's own address: /day/2026-11-15.
export function dayPath(date: string): string {
  return `/day/${date}`;
}

// [0-9], not \d: see time.ts.
const DAY_PATH = /^\/day\/([0-9]{4}-[0-9]{2}-[0-9]{2})$/;

// dayOfPath returns the date a path names, or null when the path isn't a
// day the page may open: not a day's address at all, not a real date, a
// date before the floor, or one after today. today is the device's date
// ("YYYY-MM-DD", from todayISO). The server holds the same two limits and
// refuses a day outside them whatever the page does.
//
// The path is whatever someone typed in the address bar, so nothing here
// throws.
export function dayOfPath(path: string, today: string): string | null {
  const date = DAY_PATH.exec(path)?.[1];
  if (date === undefined || !isDate(date)) {
    return null;
  }
  // "YYYY-MM-DD" strings sort like the dates they name.
  return date >= EARLIEST_DATE && date <= today ? date : null;
}

// ---- the graph's address (docs/tech-stack.md §8) ----
//
//   /                                  the last 14 days, ending today
//   /?days=30                          a preset, ending today
//   /?days=14&to=2026-10-25            a preset, paged back
//   /?from=2026-10-01&to=2026-11-08    a custom range
//   …&day=2026-11-05                   the popup, open on that day
//
//   /?view=cycle                       Cycle view: the current cycle
//   /?view=cycle&cycle=2026-10-04      the cycle holding 4 October
//   /?days=30&view=cycle               the same as the first, and Dates is
//                                      on 30 days when she goes back to it
//
// What isn't written is the default, so "/" always shows the latest days,
// even when it was saved yesterday, and "/?view=cycle" the current cycle.
//
// A cycle is named by a date inside it, never by its number: an earlier
// start renumbers it, and its own start can be deleted. Which page holds
// the date is cyclePages.ts's answer, once the cycles are read.

export type GraphAddress = {
  view: "dates" | "cycle";
  // The Dates window, kept while Cycle view is shown.
  window: GraphWindow;
  // The window was picked in Custom, not with a preset.
  custom: boolean;
  // In Cycle view, a date in the cycle shown, or null for the current one.
  // Always null in Dates view.
  cycle: string | null;
  // The day the popup is open on, or null with it closed.
  day: string | null;
};

// A date the address may name: a real one, from the floor to today.
function usable(date: string | undefined, today: string): date is string {
  return (
    date !== undefined && isDate(date) && date >= EARLIEST_DATE && date <= today
  );
}

// graphPath writes the address of a graph state. graphOfAddress reads it
// back unchanged.
export function graphPath(address: GraphAddress, today: string): string {
  const { view, window: w, custom, cycle, day } = address;
  const params = new URLSearchParams();
  const days = windowDays(w);
  if (custom) {
    params.set("from", w.from);
    params.set("to", w.to);
  } else if (w.to !== today) {
    params.set("days", String(days));
    params.set("to", w.to);
  } else if (days !== DEFAULT_DAYS) {
    params.set("days", String(days));
  }
  if (view === "cycle") {
    params.set("view", "cycle");
    if (cycle !== null) {
      params.set("cycle", cycle);
    }
  }
  if (day !== null) {
    params.set("day", day);
  }
  const query = params.toString();
  return query === "" ? HOME : `${HOME}?${query}`;
}

// graphOfAddress reads the graph's state from the query string (with or
// without its "?"). The address is whatever someone typed or saved, so
// nothing here throws: a window the page can't use (a date that isn't
// one, a future one, an end before the start, more than 90 days, a length
// that isn't a preset, a parameter given twice) is the default window, and
// a popup day outside the window is no popup. In Cycle view the day can be
// any date, because the cycle holding it is shown (cyclePages.ts), and a
// cycle's date the page can't use is the current cycle. Other parameters
// are ignored. The page then replaces the address with graphPath of what it
// read, so the bar always says what is shown.
export function graphOfAddress(search: string, today: string): GraphAddress {
  const params = new URLSearchParams(search);
  // undefined when absent or given more than once.
  const one = (name: string) => {
    const all = params.getAll(name);
    return all.length === 1 ? all[0] : undefined;
  };
  const given = (name: string) => params.has(name);

  let chosen: GraphWindow | null = null;
  let custom = false;
  if (given("from")) {
    const from = one("from");
    const to = one("to");
    if (
      !given("days") &&
      usable(from, today) &&
      usable(to, today) &&
      from <= to &&
      windowDays({ from, to }) <= MAX_DAYS
    ) {
      chosen = { from, to };
      custom = true;
    }
  } else if (given("days")) {
    const days = PRESETS.find((n) => String(n) === one("days"));
    const to = given("to") ? one("to") : today;
    if (days !== undefined && usable(to, today)) {
      const from = addDays(to, -(days - 1));
      if (from >= EARLIEST_DATE) {
        chosen = { from, to };
      }
    }
  }
  const w = chosen ?? defaultWindow(today);

  const day = one("day");
  if (one("view") === "cycle") {
    const cycle = one("cycle");
    return {
      view: "cycle",
      window: w,
      custom,
      cycle: usable(cycle, today) ? cycle : null,
      day: usable(day, today) ? day : null,
    };
  }
  const open = usable(day, today) && day >= w.from && day <= w.to ? day : null;
  return { view: "dates", window: w, custom, cycle: null, day: open };
}
