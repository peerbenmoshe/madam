// Run by `npm test`. Plain JavaScript for the reason given in date.test.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";

const { AXIS_MAX, BARS_HEIGHT, DATE_WIDTH, VALUES_FROM, axisTop, barChart } =
  await import("./bars.ts");
const { addDays } = await import("./date.ts");

// The drawing's width on a phone: the screen less its two 16px gutters.
const PHONES = { 390: 358, 360: 328 };

// Bars for these completed lengths, then an ongoing cycle of `now` days, as
// cycleList.ts gives them.
function barsOf(lengths, now = 8) {
  let start = "2026-11-01";
  const bars = [{ start, days: now, ongoing: true }];
  for (const days of [...lengths].reverse()) {
    start = addDays(start, -days);
    bars.unshift({ start, days, ongoing: false });
  }
  return bars;
}
const usual = (n) =>
  Array.from({ length: n }, (_, i) => [28, 29, 27, 30, 26][i % 5]);

// A value's width, as bars.ts measures it.
const valueWidth = (s) =>
  s.value === "ongoing" ? 45.2 : String(s.days).length * 7.6;
function dateBox(s) {
  const { x, anchor } = s.date;
  const left =
    anchor === "middle"
      ? x - DATE_WIDTH / 2
      : anchor === "end"
        ? x - DATE_WIDTH
        : x;
  return { left, right: left + DATE_WIDTH };
}

test("the mock's four cycles: equal bands, every value and date, the axis to 35", () => {
  const chart = barChart(barsOf([28, 26, 31]), PHONES[360]);
  assert.deepEqual(
    chart.grid.map((g) => g.value),
    [0, 7, 14, 21, 28, 35],
  );
  const widths = chart.bars.map((b) => b.width);
  assert.ok(
    widths.every((w) => Math.abs(w - widths[0]) < 1e-9),
    String(widths),
  );
  assert.deepEqual(
    chart.bars.map((b) => b.value),
    ["days", "days", "days", "ongoing"],
  );
  assert.ok(chart.bars.every((b) => b.date !== null));
  assert.equal(chart.height, BARS_HEIGHT);
  // A 28-day bar is 28/35 of the plot.
  const b = chart.bars[0];
  assert.ok(
    Math.abs(b.height - (28 / 35) * (chart.plot.bottom - chart.plot.top)) <
      1e-9,
  );
  assert.equal(b.y + b.height, chart.plot.bottom);
});

test("the axis rises by weeks from 35 to at most 49", () => {
  assert.equal(axisTop(0), 35);
  assert.equal(axisTop(35), 35);
  assert.equal(axisTop(36), 42);
  assert.equal(axisTop(42), 42);
  assert.equal(axisTop(43), 49);
  assert.equal(axisTop(150), AXIS_MAX);
});

test("a cycle over 49 days is cut, reaches the top, and keeps its value", () => {
  for (const many of [false, true]) {
    const lengths = many ? [...usual(40), 150, ...usual(5)] : [28, 29, 150, 27];
    const chart = barChart(barsOf(lengths), PHONES[360]);
    const long = chart.bars.find((b) => b.days === 150);
    assert.equal(long.cut, true);
    assert.equal(long.y, chart.plot.top);
    assert.ok(long.breakY > chart.plot.top && long.breakY < chart.plot.bottom);
    // Even where the others' values are gone, a cut bar's stays: it is the
    // only way to tell 150 from 49.
    assert.equal(long.value, "days", `with many cycles: ${many}`);
    assert.ok(chart.bars.filter((b) => b !== long).every((b) => !b.cut));
  }
  // And a long current cycle is cut too.
  const current = barChart(barsOf([28, 29, 27], 120), PHONES[390]).bars.at(-1);
  assert.deepEqual([current.cut, current.value], [true, "ongoing"]);
});

test("a cycle of 42 days raises the axis to 42 and is drawn whole", () => {
  const chart = barChart(barsOf([28, 42, 27]), PHONES[390]);
  assert.equal(chart.grid.at(-1).value, 42);
  assert.ok(chart.bars.every((b) => !b.cut));
});

test("the ongoing band keeps room for its word; the others share the rest", () => {
  const chart = barChart(barsOf(usual(13)), PHONES[360]);
  const [a, b] = chart.bars;
  const band = b.centre - a.centre;
  const lastBand = 2 * (chart.plot.right - chart.bars.at(-1).centre);
  assert.ok(lastBand >= 51.2, String(lastBand));
  // 14 cycles at 360px: the bands still hold every value (design-brief §6.4).
  assert.ok(band >= VALUES_FROM, String(band));
  assert.ok(chart.bars.every((s) => s.value !== null));
});

test("narrower than 17px a band, only the ongoing value and cut values show", () => {
  const chart = barChart(barsOf(usual(26)), PHONES[360]);
  assert.deepEqual(
    chart.bars.filter((s) => s.value !== null).map((s) => s.value),
    ["ongoing"],
  );
});

test("one bar alone: the current cycle, 46px at most, in the middle", () => {
  const chart = barChart(
    [{ start: "2026-11-01", days: 8, ongoing: true }],
    PHONES[390],
  );
  const [b] = chart.bars;
  assert.equal(b.width, 46);
  assert.ok(
    Math.abs(b.centre - (chart.plot.left + chart.plot.right) / 2) < 1e-9,
  );
  assert.equal(b.value, "ongoing");
});

test("no bars: only the paper", () => {
  const chart = barChart([], PHONES[390]);
  assert.deepEqual(chart.bars, []);
  assert.equal(chart.grid.at(-1).value, 35);
});

test("from 1 to 80 cycles, at both phones: nothing overlaps or leaves the drawing (AC-25)", () => {
  for (const [phone, width] of Object.entries(PHONES)) {
    for (let n = 0; n < 80; n++) {
      for (const lengths of [
        usual(n),
        n > 2
          ? usual(n).map((d, i) => (i === 1 || i === 2 ? 150 : d))
          : usual(n),
      ]) {
        const chart = barChart(barsOf(lengths), width);
        const at = `${n + 1} cycles at ${phone}px`;
        // Bars inside the plot, apart from each other.
        for (const [i, s] of chart.bars.entries()) {
          assert.ok(
            s.x >= chart.plot.left - 1e-9 &&
              s.x + s.width <= chart.plot.right + 1e-9,
            `${at}: bar ${i} outside`,
          );
          const next = chart.bars[i + 1];
          if (next)
            assert.ok(
              s.x + s.width < next.x,
              `${at}: bars ${i} and ${i + 1} touch`,
            );
        }
        // Dates: the newest always, none past the edges, 6px apart.
        const dates = chart.bars.filter((s) => s.date !== null).map(dateBox);
        assert.ok(chart.bars.at(-1).date !== null, `${at}: no newest date`);
        for (const [i, d] of dates.entries()) {
          assert.ok(
            d.left >= -1e-9 && d.right <= width + 1e-9,
            `${at}: date ${i} outside`,
          );
          if (dates[i + 1])
            assert.ok(
              d.right + 6 <= dates[i + 1].left + 1e-9,
              `${at}: dates ${i} and ${i + 1} crowd`,
            );
        }
        // Values: none overlapping another at about the same height.
        const values = chart.bars
          .filter((s) => s.value !== null)
          .map((s) => ({
            left: s.centre - valueWidth(s) / 2,
            right: s.centre + valueWidth(s) / 2,
            y: s.valueY,
          }));
        for (const [i, a] of values.entries()) {
          for (const b of values.slice(i + 1)) {
            assert.ok(
              Math.abs(a.y - b.y) >= 13 ||
                a.right <= b.left ||
                b.right <= a.left,
              `${at}: values overlap`,
            );
          }
          assert.ok(a.left >= 0 && a.right <= width, `${at}: a value outside`);
        }
      }
    }
  }
});
