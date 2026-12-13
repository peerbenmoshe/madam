// Run by `npm test`. Plain JavaScript for the reason given in date.test.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";

const { cyclesScreen } = await import("./cycleList.ts");
const { addDays, daysBetween } = await import("./date.ts");

const TODAY = "2026-11-08";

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
  stats: null,
});
const unknown = (from, to) => ({ kind: "unknown", from, to });
const outside = (from, to) => ({ kind: "outside", from, to });

// The mock's history: an unknown-start cycle, then four.
const STARTS = ["2026-08-08", "2026-09-05", "2026-10-04", "2026-11-01"];
const MOCK = listOf(STARTS, unknown("2026-07-01", "2026-08-07"));

test("the current cycle, counted from the device's date (design-brief §6.4)", () => {
  assert.deepEqual(cyclesScreen(MOCK, TODAY).current, {
    kind: "in_cycle",
    number: 4,
    start: "2026-11-01",
    day: 8,
  });
  // On its first day.
  assert.equal(cyclesScreen(MOCK, "2026-11-01").current.day, 1);
});

test("the list: newest first, the unknown-start cycle last", () => {
  assert.deepEqual(cyclesScreen(MOCK, TODAY).rows, [
    {
      kind: "in_cycle",
      number: 4,
      start: "2026-11-01",
      end: null,
      days: 8,
      ongoing: true,
      cycle: null,
    },
    {
      kind: "in_cycle",
      number: 3,
      start: "2026-10-04",
      end: "2026-10-31",
      days: 28,
      ongoing: false,
      cycle: "2026-10-04",
    },
    {
      kind: "in_cycle",
      number: 2,
      start: "2026-09-05",
      end: "2026-10-03",
      days: 29,
      ongoing: false,
      cycle: "2026-09-05",
    },
    {
      kind: "in_cycle",
      number: 1,
      start: "2026-08-08",
      end: "2026-09-04",
      days: 28,
      ongoing: false,
      cycle: "2026-08-08",
    },
    { kind: "unknown", end: "2026-08-07", cycle: "2026-07-01" },
  ]);
});

test("the bars: every known cycle, oldest first, the current one last", () => {
  assert.deepEqual(cyclesScreen(MOCK, TODAY).bars, [
    { start: "2026-08-08", days: 28, ongoing: false },
    { start: "2026-09-05", days: 29, ongoing: false },
    { start: "2026-10-04", days: 28, ongoing: false },
    { start: "2026-11-01", days: 8, ongoing: true },
  ]);
});

test("days before a known first start are not a row, nor a bar (spec §10)", () => {
  const screen = cyclesScreen(
    listOf(["2026-11-01"], outside("2026-10-20", "2026-10-31")),
    TODAY,
  );
  assert.deepEqual(
    screen.rows.map((r) => r.kind),
    ["in_cycle"],
  );
  assert.equal(screen.bars.length, 1);
  assert.equal(screen.current.kind, "in_cycle");
});

test("the unknown-start cycle alone is the current one (AC-12)", () => {
  const screen = cyclesScreen(listOf([], unknown("2026-10-20", null)), TODAY);
  assert.deepEqual(screen.current, { kind: "unknown" });
  // Its row opens the current page: Cycle view without a named cycle.
  assert.deepEqual(screen.rows, [{ kind: "unknown", end: null, cycle: null }]);
  assert.deepEqual(screen.bars, []);
});

test('no cycle at all: "No cycle yet", no row, no bar', () => {
  for (const list of [listOf([]), listOf([], outside("2026-10-20", null))]) {
    const screen = cyclesScreen(list, TODAY);
    assert.deepEqual(screen.current, { kind: "none" });
    assert.deepEqual(screen.rows, []);
    assert.deepEqual(screen.bars, []);
  }
});

test("a start after the device's today is left out, as in Cycle view", () => {
  // Saved for 9 November, then she flew west: it is still the 8th here.
  const screen = cyclesScreen(listOf([...STARTS, "2026-11-09"]), TODAY);
  assert.deepEqual(screen.current, {
    kind: "in_cycle",
    number: 4,
    start: "2026-11-01",
    day: 8,
  });
  assert.deepEqual(screen.rows[0], {
    kind: "in_cycle",
    number: 4,
    start: "2026-11-01",
    end: null,
    days: 8,
    ongoing: true,
    cycle: null,
  });
  assert.equal(screen.bars.length, 4);
  assert.equal(screen.bars.at(-1).ongoing, true);

  // Every start in the future: the unknown-start cycle runs on to today.
  const ahead = cyclesScreen(
    listOf(["2026-11-09"], unknown("2026-10-20", "2026-11-08")),
    TODAY,
  );
  assert.deepEqual(ahead.current, { kind: "unknown" });
  assert.deepEqual(ahead.rows, [{ kind: "unknown", end: null, cycle: null }]);
});

test("a cycle far over 90 days keeps its whole length", () => {
  const screen = cyclesScreen(
    listOf(["2026-03-01", "2026-07-29", "2026-08-26"]),
    TODAY,
  );
  assert.equal(screen.bars[0].days, 150);
  assert.equal(screen.rows.at(-1).days, 150);
});
