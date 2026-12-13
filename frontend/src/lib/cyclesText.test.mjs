// Run by `npm test`. Plain JavaScript for the reason given in date.test.mjs.
// The sentences are the approved mock's (docs/design/mock.html) and
// docs/design-brief.md §6.4's, word for word.
import assert from "node:assert/strict";
import { test } from "node:test";

const t = await import("./cyclesText.ts");

test("the title, by case (design-brief §6.4)", () => {
  const known = { kind: "in_cycle", number: 4, start: "2026-11-01", day: 8 };
  assert.equal(t.currentTitle(known), "Cycle 4, day 8");
  assert.equal(t.startedLine(known), "Started Sunday 01/11/2026.");
  assert.equal(t.currentTitle({ kind: "unknown" }), "Cycle ? (start unknown)");
  assert.equal(t.startedLine({ kind: "unknown" }), null);
  assert.equal(t.currentTitle({ kind: "none" }), "No cycle yet");
  assert.equal(t.startedLine({ kind: "none" }), null);
});

test("the average: the server's tenths, the decimal point placed", () => {
  assert.equal(t.averageText(283), "28.3"); // A4
  assert.equal(t.averageText(305), "30.5"); // A9a
  assert.equal(t.averageText(203), "20.3"); // A9b
  assert.equal(t.averageText(280), "28.0"); // one decimal, always
  assert.equal(t.averageText(1500), "150.0");
  assert.equal(t.averageText(10), "1.0");
});

test("the note under the statistics (fam-rules §8, AC-12, AC-24)", () => {
  const stats = (count) => ({
    count,
    average_tenths: 283,
    shortest: 27,
    longest: 30,
    latest: 27,
  });
  assert.equal(
    t.statsNote(stats(3)),
    "In days, based on 3 completed cycles. The current cycle counts once it ends.",
  );
  assert.equal(
    t.statsNote(stats(1)),
    "In days, based on 1 completed cycle. The current cycle counts once it ends.",
  );
  assert.equal(
    t.statsNote(null),
    "Not enough data yet. Stats appear once a cycle has ended.",
  );
});

test("the list's rows", () => {
  const cycle = (over) => ({
    kind: "in_cycle",
    number: 3,
    start: "2026-10-04",
    end: "2026-10-31",
    days: 28,
    ongoing: false,
    cycle: "2026-10-04",
    ...over,
  });
  assert.equal(t.rowName(cycle()), "Cycle 3");
  assert.equal(t.rowDates(cycle()), "04/10/2026 to 31/10/2026");
  assert.equal(t.rowLength(cycle()), "28 days");

  const current = cycle({
    number: 4,
    start: "2026-11-01",
    end: null,
    days: 8,
    ongoing: true,
    cycle: null,
  });
  assert.equal(t.rowDates(current), "01/11/2026 to today");
  assert.equal(t.rowLength(current), "8 days so far");
  assert.equal(t.rowLength({ ...current, days: 1 }), "1 day so far");
  assert.equal(t.rowLength(cycle({ days: 1 })), "1 day");

  const unknown = { kind: "unknown", end: "2026-08-07", cycle: "2026-07-01" };
  assert.equal(t.rowName(unknown), "Cycle ?");
  assert.equal(t.rowDates(unknown), "Start unknown, to 07/08/2026");
  assert.equal(t.rowLength(unknown), "Length unknown");
  assert.equal(
    t.rowDates({ ...unknown, end: null }),
    "Start unknown, to today",
  );
});

test("the fixed words", () => {
  assert.deepEqual(
    [
      t.CYCLES,
      t.GRAPH,
      t.CYCLE_LENGTH,
      t.AVERAGE,
      t.SHORTEST,
      t.LONGEST,
      t.LATEST,
      t.EVERY_CYCLE,
      t.ONGOING,
    ],
    [
      "Cycles",
      "Graph",
      "Cycle length",
      "Average",
      "Shortest",
      "Longest",
      "Latest",
      "Every cycle",
      "ongoing",
    ],
  );
  assert.equal(t.barValue(150), "150");
});
