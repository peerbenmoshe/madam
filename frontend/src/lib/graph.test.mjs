// Run by `npm test`. Plain JavaScript for the reason given in date.test.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";

const {
  DEFAULT_DAYS,
  MAX_DAYS,
  PRESETS,
  axisFor,
  axisLabels,
  offScale,
  onScale,
  canPageEarlier,
  canPageLater,
  canStepEarlier,
  canStepLater,
  customLimits,
  cycleMarks,
  dateLabels,
  dayForColumn,
  defaultWindow,
  density,
  page,
  stepDay,
  swipeStep,
  windowDays,
  withPreset,
} = await import("./graph.ts");
const { addDays } = await import("./date.ts");

const TODAY = "2026-11-08";
const w = (from, to) => ({ from, to });

// ---- the window ----

test("the default window is the last 14 days, ending today", () => {
  assert.deepEqual(defaultWindow(TODAY), w("2026-10-26", TODAY));
  assert.equal(windowDays(defaultWindow(TODAY)), DEFAULT_DAYS);
  assert.deepEqual(PRESETS, [7, 14, 30, 60, 90]);
  assert.equal(MAX_DAYS, 90);
  assert.equal(windowDays(w(TODAY, TODAY)), 1);
});

test("‹ is off at her first entry, and with no entries at all", () => {
  const win = w("2026-10-26", TODAY);
  assert.equal(canPageEarlier(win, "2026-07-01"), true);
  assert.equal(canPageEarlier(win, "2026-10-25"), true);
  assert.equal(canPageEarlier(win, "2026-10-26"), false); // starts on it
  assert.equal(canPageEarlier(win, "2026-11-01"), false); // starts before it
  assert.equal(canPageEarlier(win, null), false);
});

test("› is off once the window reaches today", () => {
  assert.equal(canPageLater(w("2026-10-26", TODAY), TODAY), false);
  assert.equal(canPageLater(w("2026-10-25", "2026-11-07"), TODAY), true);
});

test("the arrows page by the whole window", () => {
  const first = "2026-07-01";
  const earlier = page(w("2026-10-26", TODAY), -1, TODAY, first);
  assert.deepEqual(earlier, w("2026-10-12", "2026-10-25"));
  assert.deepEqual(page(earlier, 1, TODAY, first), w("2026-10-26", TODAY));
  // A 90-day window pages by 90 days.
  assert.deepEqual(
    page(w("2026-08-11", TODAY), -1, TODAY, "2026-01-01"),
    w("2026-05-13", "2026-08-10"),
  );
  // With no entries there is nothing to clamp to.
  assert.deepEqual(
    page(w("2026-10-26", TODAY), -1, TODAY, null),
    w("2026-10-12", "2026-10-25"),
  );
});

test("‹ never pages before her first entry: the window stops there", () => {
  // From 26/10, 14 days earlier would start on 12/10, before 20/10.
  assert.deepEqual(
    page(w("2026-10-26", TODAY), -1, TODAY, "2026-10-20"),
    w("2026-10-20", "2026-11-02"),
  );
});

test("› never pages past today: the window ends there", () => {
  assert.deepEqual(
    page(w("2026-10-20", "2026-11-02"), 1, TODAY, "2026-10-20"),
    w("2026-10-26", TODAY),
  );
});

test("today wins over her first entry when the window is longer than her entries", () => {
  // Her first entry is a week ago: a 14-day window can't start on it
  // without ending in the future, so it ends today and starts earlier.
  assert.deepEqual(
    page(w("2026-10-26", TODAY), -1, TODAY, "2026-11-01"),
    w("2026-10-26", TODAY),
  );
  assert.deepEqual(
    withPreset(w("2026-10-26", TODAY), 30, TODAY, "2026-10-20"),
    w("2026-10-10", TODAY),
  );
});

test("a preset keeps the end date, clamped the same way", () => {
  const first = "2026-07-01";
  assert.deepEqual(
    withPreset(w("2026-10-26", TODAY), 7, TODAY, first),
    w("2026-11-02", TODAY),
  );
  assert.deepEqual(
    withPreset(w("2026-10-26", TODAY), 90, TODAY, first),
    w("2026-08-11", TODAY),
  );
  // A paged window keeps its own end.
  assert.deepEqual(
    withPreset(w("2026-10-12", "2026-10-25"), 30, TODAY, first),
    w("2026-09-26", "2026-10-25"),
  );
  // ...unless that would start before her first entry.
  assert.deepEqual(
    withPreset(w("2026-10-12", "2026-10-25"), 30, TODAY, "2026-09-30"),
    w("2026-09-30", "2026-10-29"),
  );
});

// ---- the day popup's stepping ----

test("the popup's ‹ stops at her first entry, and is off with no entries", () => {
  assert.equal(canStepEarlier("2026-07-02", "2026-07-01"), true);
  assert.equal(canStepEarlier("2026-07-01", "2026-07-01"), false);
  // A day before her first entry (a window that starts before it).
  assert.equal(canStepEarlier("2026-06-20", "2026-07-01"), false);
  assert.equal(canStepEarlier(TODAY, null), false);
});

test("the popup's › stops at today", () => {
  assert.equal(canStepLater("2026-11-07", TODAY), true);
  assert.equal(canStepLater(TODAY, TODAY), false);
});

test("a step inside the window moves one calendar day and keeps the window", () => {
  const win = w("2026-10-26", TODAY);
  const first = "2026-07-01";
  assert.deepEqual(stepDay(win, "2026-11-05", -1, TODAY, first), {
    window: win,
    day: "2026-11-04",
  });
  assert.deepEqual(stepDay(win, "2026-11-05", 1, TODAY, first), {
    window: win,
    day: "2026-11-06",
  });
});

test("a step past the window's edge pages it, as the arrows do", () => {
  const first = "2026-07-01";
  assert.deepEqual(
    stepDay(w("2026-10-26", TODAY), "2026-10-26", -1, TODAY, first),
    { window: w("2026-10-12", "2026-10-25"), day: "2026-10-25" },
  );
  assert.deepEqual(
    stepDay(w("2026-10-12", "2026-10-25"), "2026-10-25", 1, TODAY, first),
    { window: w("2026-10-26", TODAY), day: "2026-10-26" },
  );
});

test("a paged window that is clamped still holds the new day", () => {
  // By her first entry: the window starts on it, and the day is inside.
  assert.deepEqual(
    stepDay(
      w("2026-10-12", "2026-10-25"),
      "2026-10-12",
      -1,
      TODAY,
      "2026-10-05",
    ),
    { window: w("2026-10-05", "2026-10-18"), day: "2026-10-11" },
  );
  // By today: the window ends on it, and the day is inside.
  assert.deepEqual(
    stepDay(
      w("2026-10-20", "2026-11-02"),
      "2026-11-02",
      1,
      TODAY,
      "2026-07-01",
    ),
    { window: w("2026-10-26", TODAY), day: "2026-11-03" },
  );
});

test("no step past her first entry or today: null, and nothing moves", () => {
  const win = w("2026-10-26", TODAY);
  assert.equal(stepDay(win, "2026-10-26", -1, TODAY, "2026-10-26"), null);
  assert.equal(stepDay(win, TODAY, 1, TODAY, "2026-07-01"), null);
  assert.equal(stepDay(win, "2026-11-05", -1, TODAY, null), null);
});

test("from a typed window wholly before her first entry, › still finds the day", () => {
  // Paging alone would jump to her first entry and lose the day.
  assert.deepEqual(
    stepDay(
      w("2026-06-01", "2026-06-10"),
      "2026-06-10",
      1,
      TODAY,
      "2026-07-01",
    ),
    { window: w("2026-06-11", "2026-06-20"), day: "2026-06-11" },
  );
});

test("a swipe is over 60px sideways and over 1.5 times the vertical", () => {
  assert.equal(swipeStep(-61, 0), 1, "to the left: the next day");
  assert.equal(swipeStep(61, 0), -1, "to the right: the day before");
  assert.equal(swipeStep(-60, 0), null, "60px exactly is too short");
  assert.equal(swipeStep(-90, 60), null, "1.5 times exactly is too diagonal");
  assert.equal(swipeStep(-90, 59), 1);
  assert.equal(swipeStep(0, 0), null, "a tap");
  assert.equal(swipeStep(10, -200), null, "a scroll");
});

test("Custom's limits: no end before the start, at most 90 days, nothing in the future (AC-11)", () => {
  const win = w("2026-10-26", TODAY);
  const lim = customLimits(win, TODAY, "2026-01-01");
  // From: up to the end, and no more than 90 days before it.
  assert.deepEqual(lim.from, { min: "2026-08-11", max: TODAY });
  assert.equal(windowDays(w(lim.from.min, win.to)), 90);
  // To: from the start, and never after today.
  assert.deepEqual(lim.to, { min: "2026-10-26", max: TODAY });

  // An older window: To stops 90 days after From, before today.
  const old = customLimits(w("2026-06-01", "2026-06-14"), TODAY, "2026-01-01");
  assert.deepEqual(old.to, { min: "2026-06-01", max: "2026-08-29" });
  assert.equal(windowDays(w("2026-06-01", old.to.max)), 90);
});

test("Custom's From never goes before her first entry, or the floor with none", () => {
  const win = w("2026-10-26", TODAY);
  assert.equal(customLimits(win, TODAY, "2026-10-01").from.min, "2026-10-01");
  assert.equal(customLimits(win, TODAY, null).from.min, "2026-08-11");
  assert.equal(
    customLimits(w("2000-01-02", "2000-01-10"), TODAY, null).from.min,
    "2000-01-01",
  );
});

// ---- density ----

test("density follows the mock's three steps", () => {
  assert.deepEqual(density(21), {
    every: 1,
    letters: true,
    values: true,
    columnLines: true,
    dot: 5.5,
    ghost: 3.41,
  });
  // 17px is still full width; just under it thins.
  assert.equal(density(17).every, 1);
  assert.equal(density(17).letters, true);
  assert.equal(density(16.99).every, 2);
  assert.equal(density(16.99).letters, false);
  assert.equal(density(17).values, true);
  assert.equal(density(16.99).values, false);
  assert.equal(density(16.99).dot, 4);
  assert.equal(density(9).dot, 4);
  assert.equal(density(8.99).dot, 2.6);
  assert.equal(density(8.99).ghost, 1.61);
  assert.equal(density(9).ghost, 2.48);
  assert.equal(density(7).columnLines, true);
  assert.equal(density(6.99).columnLines, false);
  // The rows spike's 90 days: 3.27px at 390px, 2.93px at 360px.
  assert.equal(density(3.27).every, 6);
  assert.equal(density(2.93).every, 7);
});

test("date labels thin from the last day back", () => {
  assert.deepEqual(dateLabels(14, 21), Array(14).fill(true));
  const ninety = dateLabels(90, 2.93);
  assert.equal(ninety[89], true); // today always has its label
  assert.equal(ninety[88], false);
  assert.equal(ninety[82], true);
  // As counted in the rows spike: 13 labels at 360px, 15 at 390px.
  assert.equal(ninety.filter(Boolean).length, 13);
  assert.equal(dateLabels(90, 3.27).filter(Boolean).length, 15);
});

// ---- the Day row ----

const inCycle = (day) => ({ kind: "in_cycle", number: 2, day });
const UNKNOWN = { kind: "unknown" };
const OUTSIDE = { kind: "outside" };

test("day 1 is a circle, other cycle days and ? are labels, outside is blank", () => {
  const marks = cycleMarks(
    [OUTSIDE, UNKNOWN, UNKNOWN, inCycle(1), inCycle(2), inCycle(3)],
    21,
  );
  assert.deepEqual(marks, [null, "label", "label", "one", "label", "label"]);
});

test("at full width nothing next to a day 1 is hidden", () => {
  // 17px: a neighbour is 17px from the circle, under 19, but nothing is
  // thinned at full width, and nothing overlaps.
  const marks = cycleMarks([inCycle(9), inCycle(1), inCycle(2)], 17);
  assert.deepEqual(marks, ["label", "one", "label"]);
});

test("thinned, a label closer than 19px to a day-1 circle is hidden (Pe'er's rule)", () => {
  // 90 days at 2.93px: labels every 7th day from the last (indexes 89, 82,
  // 75, … 47, 40, 33 …). A start on index 43 puts the labels on 40 and 47
  // within 3 and 4 columns, 8.8 and 11.7px: both hidden. 33 and 54 are 10
  // and 11 columns away: shown.
  const cycles = Array.from({ length: 90 }, (_, i) =>
    i < 43 ? inCycle(i + 10) : inCycle(i - 42),
  );
  const marks = cycleMarks(cycles, 2.93);
  assert.equal(marks[43], "one");
  assert.equal(marks[40], null);
  assert.equal(marks[47], null);
  assert.equal(marks[33], "label");
  assert.equal(marks[54], "label");
  // Every other label is where dateLabels puts it.
  const dates = dateLabels(90, 2.93);
  marks.forEach((m, i) => {
    if (![40, 43, 47].includes(i)) {
      assert.equal(m === "label", dates[i], `index ${i}`);
    }
  });
});

test("the 19px reach is measured in pixels, so it depends on the width", () => {
  // At 3.27px (every 6th, from 89: …, 41, 47, 53 …) a start on 50 hides 47
  // (3 columns, 9.8px) and 53 (3 columns), but not 41 (9 columns, 29.4px).
  const cycles = Array.from({ length: 90 }, (_, i) =>
    i < 50 ? inCycle(i + 5) : inCycle(i - 49),
  );
  const marks = cycleMarks(cycles, 3.27);
  assert.deepEqual(
    [marks[41], marks[47], marks[50], marks[53]],
    ["label", null, "one", null],
  );
  // Exactly 19px away is not "closer than": 5.81 columns at 3.27px is
  // never a whole number, so check the boundary at 19/6 px a column.
  const edge = cycleMarks([inCycle(1), ...Array(6).fill(inCycle(5))], 19 / 6);
  assert.equal(edge[6], "label"); // 6 columns × 19/6 = 19px: shown
});

// Days 61 to 150 of one cycle, as Cycle view shows its last part.
const LONG = Array.from({ length: 90 }, (_, i) => inCycle(i + 61));
const labelled = (cycles, width) =>
  cycleMarks(cycles, width).flatMap((m, i) => (m === "label" ? [i] : []));

test("from day 100 the Day row's labels are 24px apart, under date labels", () => {
  // 3.62px (390px wide): dates every 6th, 21.7px; days every 12th.
  const at390 = labelled(LONG, 326 / 90);
  assert.deepEqual(at390, [5, 17, 29, 41, 53, 65, 77, 89]);
  // 3.29px (360px wide): dates every 6th, 19.7px; days every 12th.
  assert.deepEqual(labelled(LONG, 296 / 90), at390);
  const dates = dateLabels(90, 326 / 90);
  assert.ok(at390.every((i) => dates[i]));
  // One day of 100 is enough, wherever it is.
  assert.equal(labelled(LONG.slice(0, 40), 326 / 90).length, 4);
  assert.equal(labelled(LONG.slice(0, 39), 326 / 90).length, 7);
});

test("…at full width too, where the columns are under 24px", () => {
  const fourteen = LONG.slice(-14);
  assert.equal(labelled(fourteen, 23.29).length, 7);
  assert.equal(labelled(fourteen, 24).length, 14);
  // A 105-day cycle ending: the labels keep clear of the next one's circle.
  const turn = [inCycle(103), inCycle(104), inCycle(105), inCycle(1)];
  assert.deepEqual(cycleMarks([...turn, inCycle(2)], 17), [
    "label",
    null,
    null,
    "one",
    null,
  ]);
});

// ---- taps ----

function day(date, kind) {
  const reading = { raw: 3650, value: 3650 };
  return {
    date,
    entry:
      kind === "T"
        ? { reading, disturbed: false }
        : kind === "N"
          ? { reading: null, disturbed: false }
          : null,
  };
}
// A window of days from letters: T a reading, N an entry without one, M none.
function days(letters) {
  return [...letters].map((l, i) => day(addDays("2026-10-01", i), l));
}

test("at full width a tap opens exactly its own day, empty or not", () => {
  const ds = days("TMT");
  assert.equal(dayForColumn(1, ds, 17), ds[1].date);
  assert.equal(dayForColumn(0, ds, 40), ds[0].date);
});

test("narrower, a day with an entry is still its own, even without a reading", () => {
  const ds = days("TNT");
  assert.equal(dayForColumn(1, ds, 5), ds[1].date);
});

test("narrower, an empty column opens the nearest reading, the earlier on a tie", () => {
  assert.equal(dayForColumn(2, days("TMMMT"), 5), "2026-10-01");
  assert.equal(dayForColumn(1, days("MMMT"), 5), "2026-10-04");
  // An entry without a reading is skipped over.
  assert.equal(dayForColumn(1, days("NMT"), 5), "2026-10-03");
  // The edges of the window are just the end of the search.
  assert.equal(dayForColumn(0, days("MT"), 5), "2026-10-02");
});

test("the reach is max(2, ceil(N/14)) columns, else the column's own day", () => {
  // 14 days: reach 2.
  const short = days("TMMMMMMMMMMMMM");
  assert.equal(dayForColumn(2, short, 5), short[0].date);
  assert.equal(dayForColumn(3, short, 5), short[3].date);
  // 90 days: reach ceil(90/14) = 7.
  const long = days("T" + "M".repeat(89));
  assert.equal(dayForColumn(7, long, 3), long[0].date);
  assert.equal(dayForColumn(8, long, 3), long[8].date);
});

// ---- the axis ----

function withReadings(pairs) {
  return pairs.map(([value, raw], i) => ({
    date: addDays("2026-10-01", i),
    entry: { reading: { value, raw: raw ?? value }, disturbed: false },
  }));
}

test("the axis is at least 36.20–37.00 °C", () => {
  const base = { lo: 3620, hi: 3700, step: 10 };
  assert.deepEqual(axisFor([], "celsius"), base);
  assert.deepEqual(axisFor(days("MNM"), "celsius"), base);
  assert.deepEqual(
    axisFor(withReadings([[3655], [3624], [3696]]), "celsius"),
    base,
  );
});

test("it grows a tenth at a time, with a margin, to fit every value", () => {
  assert.equal(axisFor(withReadings([[3697]]), "celsius").hi, 3710);
  assert.equal(axisFor(withReadings([[3623]]), "celsius").lo, 3610);
  assert.equal(axisFor(withReadings([[3735]]), "celsius").hi, 3740);
  assert.equal(axisFor(withReadings([[3586]]), "celsius").lo, 3580);
});

test("…to at most 35.80–37.50 °C: a fever doesn't stretch it (Pe'er, 7 December)", () => {
  const most = { lo: 3580, hi: 3750, step: 10 };
  // A fever, tagged illness (the spike's E16), and one far below.
  assert.deepEqual(axisFor(withReadings([[3896], [3500]]), "celsius"), most);
  // At the limit, the margin no longer fits: 37.48 still has its dot.
  assert.equal(axisFor(withReadings([[3748]]), "celsius").hi, 3750);
  assert.equal(axisFor(withReadings([[3582]]), "celsius").lo, 3580);
  // A raw reading counts up to the limit too.
  assert.equal(axisFor(withReadings([[3700, 3790]]), "celsius").hi, 3750);
});

test("raw readings count even while hidden, so the switch never moves the axis (AC-15)", () => {
  // Adjusted to 36.97, typed as 37.04: the raw one sets the top.
  assert.equal(axisFor(withReadings([[3697, 3704]]), "celsius").hi, 3710);
  assert.equal(axisFor(withReadings([[3630, 3616]]), "celsius").lo, 3610);
});

test("°F: at least 97.2–98.6 in 0.2 steps (an assumption until Slice 9)", () => {
  assert.deepEqual(axisFor([], "fahrenheit"), { lo: 9720, hi: 9860, step: 20 });
  assert.equal(axisFor(withReadings([[9860]]), "fahrenheit").hi, 9880);
  // At most 96.4–99.6: 35.8 and 37.5 °C, outward to the 0.2 steps.
  assert.deepEqual(axisFor(withReadings([[10200], [9500]]), "fahrenheit"), {
    lo: 9640,
    hi: 9960,
    step: 20,
  });
});

test("a value outside the axis is off the scale, above or below; the edges aren't", () => {
  const axis = { lo: 3580, hi: 3750, step: 10 };
  assert.equal(offScale(3890, axis), "above");
  assert.equal(offScale(3751, axis), "above");
  assert.equal(offScale(3750, axis), null);
  assert.equal(offScale(3655, axis), null);
  assert.equal(offScale(3580, axis), null);
  assert.equal(offScale(3579, axis), "below");
});

test("the line runs to the marker: a value is drawn clamped to the axis", () => {
  const axis = { lo: 3580, hi: 3750, step: 10 };
  assert.equal(onScale(3890, axis), 3750);
  assert.equal(onScale(3500, axis), 3580);
  assert.equal(onScale(3655, axis), 3655);
});

// The chart's plot is 236px tall, and a label needs 16px.
const range = (lo, hi, step) =>
  Array.from({ length: (hi - lo) / step + 1 }, (_, i) => lo + i * step);

test("every tenth has its label while they fit", () => {
  assert.deepEqual(
    axisLabels({ lo: 3620, hi: 3700, step: 10 }, 236),
    range(3620, 3700, 10),
  );
  // 14 steps: 16.9px each, still room.
  assert.equal(axisLabels({ lo: 3620, hi: 3760, step: 10 }, 236).length, 15);
});

test("a stretched axis labels every 0.2, 0.5 or 1.0, on round values", () => {
  // 15 steps: 15.7px each, too close.
  assert.deepEqual(
    axisLabels({ lo: 3620, hi: 3770, step: 10 }, 236),
    range(3620, 3760, 20),
  );
  // At the axis's limit, 35.80–37.50: 17 steps of 13.9px, every 0.2.
  assert.deepEqual(
    axisLabels({ lo: 3580, hi: 3750, step: 10 }, 236),
    range(3580, 3740, 20),
  );
  // Before the limit, a 38.90 fever stretched it: 28 steps of 8.4px.
  assert.deepEqual(
    axisLabels({ lo: 3620, hi: 3900, step: 10 }, 236),
    range(3620, 3900, 20),
  );
  // 41 steps of 5.8px would want every third: never 0.3, so every 0.5.
  assert.deepEqual(
    axisLabels({ lo: 3490, hi: 3900, step: 10 }, 236),
    range(3500, 3900, 50),
  );
  // An odd start labels the round values inside it, not the start.
  assert.deepEqual(
    axisLabels({ lo: 3610, hi: 3900, step: 10 }, 236),
    range(3620, 3900, 20),
  );
});

test("°F labels count in its own 0.2 steps", () => {
  assert.deepEqual(
    axisLabels({ lo: 9720, hi: 9860, step: 20 }, 236),
    range(9720, 9860, 20),
  );
  // 9720–10300: 29 steps of 8.1px, so every 0.4 °F.
  assert.deepEqual(
    axisLabels({ lo: 9720, hi: 10300, step: 20 }, 236),
    range(9720, 10280, 40),
  );
});
