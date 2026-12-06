// Run by `npm test`. Plain JavaScript for the reason given in date.test.mjs.
//
// docs/fam-rules.md §12.14, the line's vectors L1–L9, exactly as the table
// writes them: a window of days in letters, and the lines drawn, each as
// the days (numbered from 1) it passes through.
import assert from "node:assert/strict";
import { test } from "node:test";

const { lineRuns } = await import("./segments.ts");

// One day of the range answer (GET /api/days) per letter, with only what
// the line reads.
const reading = { raw: 3650, value: 3650 };
const LETTERS = {
  T: { entry: { reading, disturbed: false } }, // a reading
  D: { entry: { reading, disturbed: true } }, // a disturbed reading
  M: { entry: null }, // no entry
  N: { entry: { reading: null, disturbed: false } }, // no temperature
  // A tag without a temperature. The server sends disturbed false here
  // (fam-rules §7, E18); X! is the same day if it ever sent true.
  X: { entry: { reading: null, disturbed: false } },
  "X!": { entry: { reading: null, disturbed: true } },
};

function window(letters) {
  return letters === "" ? [] : letters.split(" ").map((l) => LETTERS[l]);
}
// The lines as the table writes them: days numbered from 1.
function lines(letters) {
  return lineRuns(window(letters)).map((run) => run.map((i) => i + 1));
}

const VECTORS = [
  ["L1", "T D T", [[1, 3]]], // AC-10: the ring is stepped over
  ["L2", "T D D T", [[1, 4]]], // two rings in a row
  ["L3", "T M T", []], // a missing day is a gap: two lone dots
  ["L4", "T M M M T", []], // a longer gap
  ["L5", "T N T", []], // AC-13: an entry without a temperature is a gap
  ["L6", "T D M T", []], // a missing day ends the line after a ring
  ["L7", "M T M", []], // a lone reading draws no line
  ["L8", "D T T", [[2, 3]]], // a ring at the left edge: the line starts on day 2
  ["L9", "T X T", []], // a tag without a temperature is a gap, not a ring
];

for (const [name, days, want] of VECTORS) {
  test(`${name}: ${days}`, () => {
    assert.deepEqual(lines(days), want);
  });
}

test("L9 holds even if the server called the empty day disturbed", () => {
  assert.deepEqual(lines("T X! T"), []);
});

test("longer windows join the rules up", () => {
  // Two lines either side of a gap, each stepping over a ring.
  assert.deepEqual(lines("T D T T M T T D T"), [
    [1, 3, 4],
    [6, 7, 9],
  ]);
  // Rings only, or nothing at all: no line.
  assert.deepEqual(lines("D D D"), []);
  assert.deepEqual(lines(""), []);
  // A ring at the right edge: the line stops on the last reading before it.
  assert.deepEqual(lines("T T D"), [[1, 2]]);
  // Every day read: one line through all of them.
  assert.deepEqual(lines("T T T T"), [[1, 2, 3, 4]]);
});
