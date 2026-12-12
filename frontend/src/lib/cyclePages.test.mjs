// Run by `npm test`. Plain JavaScript for the reason given in date.test.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";

const { canStep, pagesOf, shownPage, stepInPages, turnPage } =
  await import("./cyclePages.ts");
const { addDays, daysBetween } = await import("./date.ts");
const { MAX_DAYS, windowDays } = await import("./graph.ts");

const TODAY = "2026-11-08";
const w = (from, to) => ({ from, to });

// GET /api/cycles' answer for these starts, as the server builds it.
const listOf = (starts, before = null) => ({
  before,
  cycles: starts.map((start, i) => {
    const next = starts[i + 1];
    return {
      number: i + 1,
      start,
      end: next ? addDays(next, -1) : null,
      length: next ? daysBetween(start, next) : null,
    };
  }),
});
const unknown = (from, to) => ({ kind: "unknown", from, to });
const outside = (from, to) => ({ kind: "outside", from, to });

// Four cycles after an unknown-start one, as in the mock.
const STARTS = ["2026-08-08", "2026-09-05", "2026-10-04", "2026-11-01"];
const USUAL = listOf(STARTS, unknown("2026-07-01", "2026-08-07"));

test("a page per cycle, oldest first, the current one up to today (AC-18, AC-19)", () => {
  const pages = pagesOf(USUAL, TODAY);
  assert.deepEqual(
    pages.map((p) => [p.kind, p.number, p.window, p.open]),
    [
      ["unknown", null, w("2026-07-01", "2026-08-07"), false],
      ["in_cycle", 1, w("2026-08-08", "2026-09-04"), false],
      ["in_cycle", 2, w("2026-09-05", "2026-10-03"), false],
      ["in_cycle", 3, w("2026-10-04", "2026-10-31"), false],
      ["in_cycle", 4, w("2026-11-01", TODAY), true],
    ],
  );
  assert.ok(pages.every((p) => p.part === null));
});

test("days before a known start are a page of their own kind (AC-20)", () => {
  const [first, second] = pagesOf(
    listOf(["2026-11-01"], outside("2026-10-20", "2026-10-31")),
    TODAY,
  );
  assert.deepEqual(
    [first.kind, first.number, first.window, first.open],
    ["outside", null, w("2026-10-20", "2026-10-31"), false],
  );
  assert.equal(second.number, 1);
});

test("no start at all: one page, from her first entry to today", () => {
  for (const before of [
    unknown("2026-10-20", null),
    outside("2026-10-20", null),
  ]) {
    const pages = pagesOf(listOf([], before), TODAY);
    assert.equal(pages.length, 1);
    assert.deepEqual(
      [pages[0].kind, pages[0].window, pages[0].open],
      [before.kind, w("2026-10-20", TODAY), true],
    );
  }
});

test("nothing at all: one page, today alone, in no cycle", () => {
  const pages = pagesOf(listOf([]), TODAY);
  assert.equal(pages.length, 1);
  assert.deepEqual(
    [pages[0].kind, pages[0].number, pages[0].window, pages[0].open],
    ["outside", null, w(TODAY, TODAY), true],
  );
});

test("a cycle on its first day is one day long", () => {
  const pages = pagesOf(listOf([...STARTS, TODAY]), TODAY);
  assert.deepEqual(pages.at(-1).window, w(TODAY, TODAY));
  assert.deepEqual(pages.at(-2).window, w("2026-11-01", "2026-11-07"));
});

// ---- over 90 days: in parts, counted back from the last day (AC-21) ----

// The pages of one finished cycle of `days` days, followed by another.
const START = "2026-01-01";
function partsOf(days) {
  const pages = pagesOf(listOf([START, addDays(START, days)]), TODAY);
  return pages.filter((p) => p.number === 1);
}
const cycleDays = (p) => [
  daysBetween(START, p.window.from) + 1,
  daysBetween(START, p.window.to) + 1,
];

test("the parts of a long cycle (tech-stack.md §8's table)", () => {
  for (const [days, want] of [
    [90, [[1, 90]]],
    [
      91,
      [
        [1, 1],
        [2, 91],
      ],
    ],
    [
      150,
      [
        [1, 60],
        [61, 150],
      ],
    ],
    [
      180,
      [
        [1, 90],
        [91, 180],
      ],
    ],
    [
      200,
      [
        [1, 20],
        [21, 110],
        [111, 200],
      ],
    ],
  ]) {
    const parts = partsOf(days);
    assert.deepEqual(parts.map(cycleDays), want, `${days} days`);
    // Each part knows which of the cycle's days it shows; a whole cycle
    // is no part.
    assert.deepEqual(
      parts.map((p) => p.part && [p.part.from, p.part.to]),
      want.length === 1 ? [null] : want,
      `${days} days: the part's own numbers`,
    );
  }
});

test("a long current cycle opens on its latest 90 days, and only that part runs to today", () => {
  const start = addDays(TODAY, -149); // today is day 150
  const pages = pagesOf(listOf([start]), TODAY);
  assert.deepEqual(
    pages.map((p) => [p.window, p.open, p.part]),
    [
      [w(start, addDays(start, 59)), false, { from: 1, to: 60 }],
      [w(addDays(start, 60), TODAY), true, { from: 61, to: 150 }],
    ],
  );
  // Nothing ends it, whichever part is shown.
  assert.deepEqual(
    pages.map((p) => p.ended),
    [false, false],
  );
});

test("whether a later start ends a page's stretch, in every part of it", () => {
  const ended = (list) => pagesOf(list, TODAY).map((p) => p.ended);
  assert.deepEqual(ended(USUAL), [true, true, true, true, false]);
  assert.deepEqual(ended(listOf([], outside("2026-06-01", null))), [
    false,
    false,
  ]);
  assert.deepEqual(
    ended(listOf(["2026-11-01"], outside("2026-06-01", "2026-10-31"))),
    [true, true, false],
  );
  assert.deepEqual(ended(listOf([])), [false]);
});

test("every date is on exactly one page, none longer than 90 days", () => {
  for (const lengths of [
    [1],
    [28, 30],
    [1, 2, 89],
    [90, 91, 3],
    [400, 27],
    [179, 180, 181],
  ]) {
    const starts = [];
    let at = addDays(TODAY, -5);
    for (const n of lengths) {
      starts.unshift(at);
      at = addDays(at, -n);
    }
    starts.unshift(at);
    const first = addDays(at, -120);
    const pages = pagesOf(
      listOf(starts, unknown(first, addDays(at, -1))),
      TODAY,
    );
    let next = first;
    for (const p of pages) {
      assert.equal(p.window.from, next, "no hole and no overlap");
      const days = windowDays(p.window);
      assert.ok(days >= 1 && days <= MAX_DAYS, `${days} days`);
      next = addDays(p.window.to, 1);
    }
    assert.equal(next, addDays(TODAY, 1), "up to today");
  }
});

// ---- the device's own today ----

test("a start after the device's today isn't shown yet", () => {
  // Saved on the 8th in Israel; the phone landed where it is still the 7th.
  const pages = pagesOf(listOf(["2026-10-04", "2026-11-08"]), "2026-11-07");
  assert.equal(pages.length, 1);
  assert.deepEqual(
    [pages[0].number, pages[0].window, pages[0].open],
    [1, w("2026-10-04", "2026-11-07"), true],
  );
});

test("a cycle that ends after the device's today ends today", () => {
  // The next start is two days ahead of this phone's date.
  const pages = pagesOf(listOf(["2026-10-04", "2026-11-09"]), "2026-11-07");
  assert.deepEqual(pages.at(-1).window, w("2026-10-04", "2026-11-07"));
  assert.equal(pages.at(-1).open, true);
});

test("entries only after the device's today are nothing yet", () => {
  const pages = pagesOf(listOf([], unknown("2026-11-08", null)), "2026-11-07");
  assert.deepEqual(
    [pages.length, pages[0].kind, pages[0].window],
    [1, "outside", w("2026-11-07", "2026-11-07")],
  );
});

// ---- which page an address shows ----

const at = (cycle, day = null, list = USUAL) =>
  shownPage(pagesOf(list, TODAY), { cycle, day });

test("no date named: the current cycle", () => {
  assert.deepEqual(at(null), { index: 4, cycle: null, day: null });
});

test("a date names the page that holds it, and is written as its first day", () => {
  assert.deepEqual(at("2026-10-04"), {
    index: 3,
    cycle: "2026-10-04",
    day: null,
  });
  assert.deepEqual(at("2026-10-20"), {
    index: 3,
    cycle: "2026-10-04",
    day: null,
  });
  assert.deepEqual(at("2026-10-31").index, 3); // its last day
  assert.deepEqual(at("2026-07-15"), {
    index: 0,
    cycle: "2026-07-01",
    day: null,
  });
});

test("the current cycle is never written, so a saved address stays current", () => {
  assert.deepEqual(at("2026-11-03"), { index: 4, cycle: null, day: null });
});

test("a deleted start: the cycle that day is in now", () => {
  const without = listOf(
    STARTS.filter((s) => s !== "2026-10-04"),
    USUAL.before,
  );
  assert.deepEqual(at("2026-10-04", null, without), {
    index: 2,
    cycle: "2026-09-05",
    day: null,
  });
});

test("a date before every page shows the first one", () => {
  assert.deepEqual(at("2026-01-01"), {
    index: 0,
    cycle: "2026-07-01",
    day: null,
  });
});

test("the popup's day decides the page, whatever cycle is named", () => {
  assert.deepEqual(at("2026-10-04", "2026-10-20"), {
    index: 3,
    cycle: "2026-10-04",
    day: "2026-10-20",
  });
  assert.deepEqual(at(null, "2026-10-20").index, 3);
  // AC-23: she made 20 October a start, so it left the cycle named.
  const more = listOf(
    ["2026-08-08", "2026-09-05", "2026-10-04", "2026-10-20", "2026-11-01"],
    USUAL.before,
  );
  assert.deepEqual(at("2026-10-04", "2026-10-20", more), {
    index: 4,
    cycle: "2026-10-20",
    day: "2026-10-20",
  });
});

test("a popup day before every page is no popup", () => {
  assert.deepEqual(at("2026-10-04", "2026-01-01"), {
    index: 3,
    cycle: "2026-10-04",
    day: null,
  });
});

test("‹ and › turn one page, and stop at the first and the last (AC-19)", () => {
  const pages = pagesOf(USUAL, TODAY);
  assert.deepEqual(turnPage(pages, 4, -1), {
    index: 3,
    cycle: "2026-10-04",
    day: null,
  });
  assert.deepEqual(turnPage(pages, 3, 1), { index: 4, cycle: null, day: null });
  assert.deepEqual(turnPage(pages, 1, -1), {
    index: 0,
    cycle: "2026-07-01",
    day: null,
  });
  assert.equal(turnPage(pages, 0, -1), null);
  assert.equal(turnPage(pages, 4, 1), null);
});

// ---- the popup's steps ----

test("a step inside the page keeps it", () => {
  const pages = pagesOf(USUAL, TODAY);
  assert.deepEqual(stepInPages(pages, "2026-11-05", -1), {
    index: 4,
    cycle: null,
    day: "2026-11-04",
  });
});

test("a step out moves to the page holding that day (AC-22)", () => {
  const pages = pagesOf(USUAL, TODAY);
  assert.deepEqual(stepInPages(pages, "2026-11-01", -1), {
    index: 3,
    cycle: "2026-10-04",
    day: "2026-10-31",
  });
  assert.deepEqual(stepInPages(pages, "2026-10-31", 1), {
    index: 4,
    cycle: null,
    day: "2026-11-01",
  });
  // Into the unknown-start cycle.
  assert.deepEqual(stepInPages(pages, "2026-08-08", -1), {
    index: 0,
    cycle: "2026-07-01",
    day: "2026-08-07",
  });
});

test("the steps stop at the first day shown and at today", () => {
  const pages = pagesOf(USUAL, TODAY);
  assert.equal(stepInPages(pages, "2026-07-01", -1), null);
  assert.equal(stepInPages(pages, TODAY, 1), null);
  assert.equal(canStep(pages, "2026-07-01", -1), false);
  assert.equal(canStep(pages, "2026-07-02", -1), true);
  assert.equal(canStep(pages, TODAY, 1), false);
  assert.equal(canStep(pages, "2026-11-07", 1), true);
});

test("a start before her first entry can be stepped to", () => {
  // The server sends no "before" then, and the cycle's own days show.
  const pages = pagesOf(listOf(["2026-11-01"]), TODAY);
  assert.equal(canStep(pages, "2026-11-02", -1), true);
  assert.equal(canStep(pages, "2026-11-01", -1), false);
});
