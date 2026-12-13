// The Cycles screen's bar chart, as numbers (docs/design-brief.md §6.4,
// docs/tech-stack.md §8): where each bar, label, gridline and break mark
// goes at a given width. The component (CycleBars.tsx) only draws what this
// returns. Plain functions with no browser, tested in bars.test.mjs.
//
// The geometry is the mock's (renderBars in docs/design/mock.html); what it
// adds is what the mock had no data to need: any number of cycles, and one
// far longer than 35 days.

import type { Bar } from "./cycleList.ts";

export const BARS_HEIGHT = 190;
// The plot's margins: the axis's numbers on the left, the values above,
// the dates below.
const LEFT = 26;
const RIGHT = 4;
const TOP = 22;
const BOTTOM = 26;
const PLOT_HEIGHT = BARS_HEIGHT - TOP - BOTTOM;

// The axis: gridlines every week, at least to 35 days, rising by weeks to
// fit the longest bar, but no further than 49. A longer bar is cut.
export const AXIS_STEP = 7;
const AXIS_MIN = 35;
export const AXIS_MAX = 49;

// Text, measured in headless Chrome with the app's font (docs/tech-stack.md
// §8): a digit of a value (12px, weight 700, tabular) is 7.6px wide;
// "ongoing" is 45.2px; a date, "01/11/2026" at 11px, 64.6px.
const DIGIT = 7.6;
const ONGOING_WIDTH = 45.2;
export const DATE_WIDTH = 64.6;
// The clear space kept between two labels.
const GAP = 6;
// The ongoing bar's band is at least this wide, so its word stays in it.
const ONGOING_BAND = ONGOING_WIDTH + GAP;
// From this band width, every value fits above its bar: a two-digit value
// is 15.2px.
export const VALUES_FROM = 17;

// A bar is 58% of its band, at most 46px; the ongoing one at least 20px.
const BAR_SHARE = 0.58;
const BAR_MAX = 46;
const ONGOING_MIN = 20;
// Under this width a bar's outline is thinner, or it would be all outline.
const THIN = 6;

export type BarShape = {
  start: string;
  days: number;
  ongoing: boolean;
  x: number; // the bar's left edge
  y: number; // its top
  width: number;
  height: number;
  // Its corners' radius, and its outline's width.
  radius: number;
  stroke: number;
  // Longer than the axis: drawn to the top and cut by a break mark at
  // breakY.
  cut: boolean;
  breakY: number;
  // The middle of its band, where its value and date are centred.
  centre: number;
  // What is written above it ("28", or "ongoing" for the current cycle),
  // with its baseline; null when its band is too narrow.
  value: "days" | "ongoing" | null;
  valueY: number;
  // Where its start date is written under the axis, and from which end;
  // null when it would crowd the date after it.
  date: { x: number; anchor: "middle" | "end" | "start" } | null;
};

export type BarChart = {
  width: number;
  height: number;
  plot: { left: number; right: number; top: number; bottom: number };
  // The gridlines' values (0, 7, … up to the top) and their heights.
  grid: { value: number; y: number }[];
  bars: BarShape[];
};

// The axis's top: whole weeks, from 35 to 49 days.
export function axisTop(longest: number): number {
  const weeks = Math.ceil(longest / AXIS_STEP) * AXIS_STEP;
  return Math.min(AXIS_MAX, Math.max(AXIS_MIN, weeks));
}

// barChart lays the bars out at width pixels: one per cycle with a known
// start, oldest first, the ongoing one last (cycleList.ts).
export function barChart(bars: readonly Bar[], width: number): BarChart {
  const plot = {
    left: LEFT,
    right: width - RIGHT,
    top: TOP,
    bottom: BARS_HEIGHT - BOTTOM,
  };
  const top = axisTop(Math.max(0, ...bars.map((b) => b.days)));
  const y = (days: number) =>
    plot.bottom - (Math.min(days, top) / top) * PLOT_HEIGHT;
  const grid = [];
  for (let value = 0; value <= top; value += AXIS_STEP) {
    grid.push({ value, y: y(value) });
  }

  // The bands: equal, except that the ongoing one is at least wide enough
  // for its word, and the others share what is left.
  const n = bars.length;
  const plotWidth = plot.right - plot.left;
  const last = bars.at(-1);
  const lastBand =
    last?.ongoing && n > 1
      ? Math.max(plotWidth / n, ONGOING_BAND)
      : plotWidth / n;
  const band = n > 1 ? (plotWidth - lastBand) / (n - 1) : lastBand;
  const barWidth = Math.min(BAR_MAX, band * BAR_SHARE);

  const shapes: BarShape[] = bars.map((bar, i) => {
    const isLast = i === n - 1;
    const centre = isLast
      ? plot.right - lastBand / 2
      : plot.left + band * (i + 0.5);
    const w =
      bar.ongoing && isLast
        ? Math.min(
            BAR_MAX,
            Math.max(barWidth, Math.min(ONGOING_MIN, lastBand * BAR_SHARE)),
          )
        : barWidth;
    const cut = bar.days > top;
    const barTop = y(bar.days);
    return {
      ...bar,
      x: centre - w / 2,
      y: barTop,
      width: w,
      height: plot.bottom - barTop,
      radius: Math.min(4, w / 4),
      stroke: w < THIN ? 0.75 : 1.25,
      cut,
      // Near the top, a seventh of the plot under it.
      breakY: plot.top + PLOT_HEIGHT / 7,
      centre,
      value: bar.ongoing
        ? "ongoing"
        : cut || band >= VALUES_FROM
          ? "days"
          : null,
      valueY: barTop - 8,
      date: null,
    };
  });

  // Values, from the newest back: one that would overlap a value already
  // kept is left out (two cut bars side by side, both at the top).
  const kept: { left: number; right: number; y: number }[] = [];
  for (let i = shapes.length - 1; i >= 0; i--) {
    const s = shapes[i];
    if (s.value === null) continue;
    const w =
      s.value === "ongoing" ? ONGOING_WIDTH : String(s.days).length * DIGIT;
    const box = {
      left: s.centre - w / 2,
      right: s.centre + w / 2,
      y: s.valueY,
    };
    // Text is about 12px tall: two values clash when they are closer than
    // that in height and overlap sideways.
    const clash = kept.some(
      (k) =>
        Math.abs(k.y - box.y) < 13 &&
        box.right + 2 > k.left &&
        box.left < k.right + 2,
    );
    if (clash) {
      s.value = null;
    } else {
      kept.push(box);
    }
  }

  // Dates, from the newest back, each centred under its bar but kept inside
  // the drawing; one that would come closer than GAP to the date after it
  // is left out. So the newest date always shows.
  let nextLeft = Infinity;
  for (let i = shapes.length - 1; i >= 0; i--) {
    const s = shapes[i];
    let left = s.centre - DATE_WIDTH / 2;
    let date: BarShape["date"] = { x: s.centre, anchor: "middle" };
    if (left + DATE_WIDTH > width) {
      left = width - DATE_WIDTH;
      date = { x: width, anchor: "end" };
    } else if (left < 0) {
      left = 0;
      date = { x: 0, anchor: "start" };
    }
    if (left + DATE_WIDTH + GAP <= nextLeft) {
      s.date = date;
      nextLeft = left;
    }
  }

  return { width, height: BARS_HEIGHT, plot, grid, bars: shapes };
}
