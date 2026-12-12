// Run by `npm test`. Plain JavaScript for the reason given in date.test.mjs.
// The sentences are the approved mock's (docs/design/mock.html), word for
// word, except where a comment says otherwise.
import assert from "node:assert/strict";
import { test } from "node:test";

const t = await import("./graphText.ts");
const { OFFLINE, SESSION_REFUSED, TRY_AGAIN } = await import("./authText.ts");
const { cycleDates, cycleTitle } = t;

const reading = (over = {}) => ({
  raw: 3662,
  value: 3662,
  measured_at: "07:00",
  adjusted: false,
  timing: null,
  minutes_off: null,
  ...over,
});
const entry = (over = {}) => ({
  reading: reading(),
  disturbed: false,
  disturbances: [],
  bleeding: "none",
  secretion_category: null,
  notes: null,
  ...over,
});
const rangeDay = (over = {}) => ({
  date: "2026-11-07",
  fixed_time: "07:00",
  cycle: { kind: "in_cycle", number: 4, day: 7 },
  is_start: false,
  entry: entry(),
  ...over,
});
// GET /api/days/{today}.
const today = (
  entryOver,
  cycleDay = { kind: "in_cycle", number: 4, day: 8 },
) => ({
  date: "2026-11-08",
  fixed_time: "07:00",
  entry: entryOver === null ? null : { temperature: null, ...entryOver },
  cycle: {
    day: cycleDay,
    is_start: false,
    start_number: 4,
    suggest_if_bleeding: false,
  },
});

test("temperatures carry their unit", () => {
  assert.equal(t.temperatureText(3662, "celsius"), "36.62 °C");
  assert.equal(t.temperatureText(9792, "fahrenheit"), "97.92 °F");
  assert.equal(t.temperatureText(3600, "celsius"), "36.00 °C");
});

test("the home line: cycle, then today", () => {
  assert.equal(
    t.homeLine(today(null)),
    "Cycle 4, day 8. Nothing logged yet today.",
  );
  assert.equal(
    t.homeLine(today({ temperature: { hundredths: 3645, unit: "celsius" } })),
    "Cycle 4, day 8. This morning: 36.45 °C.",
  );
  // Not in the mock, which said "Nothing logged yet today." here too.
  assert.equal(
    t.homeLine(today({ temperature: null })),
    "Cycle 4, day 8. Today's entry has no temperature.",
  );
  assert.equal(
    t.homeLine(today(null, { kind: "unknown" })),
    "Cycle ? (start unknown), day ?. Nothing logged yet today.",
  );
  // Outside every cycle there is no cycle sentence.
  assert.equal(
    t.homeLine(today(null, { kind: "outside" })),
    "Nothing logged yet today.",
  );
});

test("the home screen's other words", () => {
  assert.equal(t.LOG_OUT, "Log out");
  assert.equal(t.LOADING, "Loading…");
  assert.equal(t.RETRY, "Try again");
});

test("the sticky button says add or edit", () => {
  assert.equal(t.todayButton(today(null)), "Add today's entry");
  assert.equal(
    t.todayButton(today({ temperature: null })),
    "Edit today's entry",
  );
});

test("the window's title and length", () => {
  const w = { from: "2026-10-26", to: "2026-11-08" };
  assert.equal(t.windowTitle(w), "26/10/2026 to 08/11/2026");
  assert.equal(t.windowLength(w), "14 days");
  assert.equal(
    t.windowLength({ from: "2026-11-08", to: "2026-11-08" }),
    "1 day",
  );
  assert.equal(
    t.windowLength({ from: "2026-08-11", to: "2026-11-08" }),
    "90 days",
  );
  assert.equal(t.UP_TO_90, "Up to 90 days.");
  assert.equal(t.EARLIER, "Earlier days");
  assert.equal(t.LATER, "Later days");
});

test("the legend uses her own measurement time", () => {
  assert.equal(
    t.legendReading("07:00"),
    "Reading, adjusted to 07:00 when taken early or late",
  );
  assert.equal(
    t.legendReading("06:30"),
    "Reading, adjusted to 06:30 when taken early or late",
  );
  // Before her time has been read.
  assert.equal(
    t.legendReading(null),
    "Reading, adjusted to your usual time when taken early or late",
  );
  assert.equal(t.LEGEND_RING, "Disturbed reading. The line skips it");
  assert.equal(t.LEGEND_OFF_SCALE, "Reading off the scale, such as a fever");
  // Written by the marker, in the axis's own unit, like its labels.
  assert.equal(t.offScaleText(3840), "38.40");
  assert.equal(t.offScaleText(3505), "35.05");
  assert.equal(t.SHOW_RAW, "Show raw readings");
});

test("the chart's rows and letters", () => {
  assert.deepEqual(t.ROW_LABELS, ["Date", "Day", "Bleeding", "Secretion"]);
  assert.deepEqual(t.SECRETION_LETTERS, {
    clear_stretchy: "C",
    milky: "M",
    sticky: "S",
  });
  assert.equal(t.cycleDayText({ kind: "in_cycle", number: 4, day: 12 }), "12");
  assert.equal(t.cycleDayText({ kind: "unknown" }), "?");
});

test("each column says its date and reading to a screen reader", () => {
  assert.equal(t.columnLabel(rangeDay(), "celsius"), "07/11/2026: 36.62 °C");
  // The plotted value, not the raw one.
  assert.equal(
    t.columnLabel(
      rangeDay({
        entry: entry({
          reading: reading({ raw: 3662, value: 3655, adjusted: true }),
        }),
      }),
      "celsius",
    ),
    "07/11/2026: 36.55 °C",
  );
  assert.equal(
    t.columnLabel(
      rangeDay({
        entry: entry({ disturbed: true, disturbances: ["alcohol"] }),
      }),
      "celsius",
    ),
    "07/11/2026: 36.62 °C, disturbed",
  );
  assert.equal(
    t.columnLabel(rangeDay({ entry: null }), "celsius"),
    "07/11/2026: no reading",
  );
  assert.equal(
    t.columnLabel(rangeDay({ entry: entry({ reading: null }) }), "celsius"),
    "07/11/2026: no reading",
  );
});

test("a failed range read is worded like the rest of the app", () => {
  assert.deepEqual(t.graphFailure({ status: 0 }), {
    kind: "message",
    message: OFFLINE,
  });
  assert.deepEqual(t.graphFailure({ status: 401 }), {
    kind: "message",
    message: SESSION_REFUSED,
  });
  assert.deepEqual(t.graphFailure({ status: 409, code: "not_onboarded" }), {
    kind: "notOnboarded",
  });
  for (const failure of [
    { status: 400, code: "bad_request" },
    { status: 422, code: "range_too_long" },
    { status: 500, code: "internal" },
  ]) {
    assert.deepEqual(t.graphFailure(failure), {
      kind: "message",
      message: TRY_AGAIN,
    });
  }
});

test("the popup's top: cycle, start, and the day without a temperature", () => {
  assert.equal(t.popupCycleLine(rangeDay()), "Cycle 4, day 7");
  assert.equal(
    t.popupCycleLine(rangeDay({ cycle: { kind: "outside" } })),
    null,
  );
  assert.equal(t.startNote(rangeDay()), null);
  assert.equal(
    t.startNote(
      rangeDay({
        is_start: true,
        cycle: { kind: "in_cycle", number: 5, day: 1 },
      }),
    ),
    "Cycle 5 starts on this day.",
  );
  assert.equal(
    t.noReadingText(rangeDay({ entry: null })),
    "Nothing logged on this day.",
  );
  assert.equal(
    t.noReadingText(rangeDay({ entry: entry({ reading: null }) })),
    "No temperature on this day.",
  );
});

test("an adjusted reading is an estimate, with how late or early", () => {
  const late = reading({
    raw: 3662,
    value: 3655,
    measured_at: "07:45",
    adjusted: true,
    timing: "late",
    minutes_off: 45,
  });
  assert.equal(
    t.estimateText(late, "07:00", "celsius"),
    "Estimate. Adjusted from 36.62 °C to your usual time, 07:00.",
  );
  assert.equal(t.timingText(late), "45 min late");
  const early = reading({
    raw: 3640,
    value: 3645,
    measured_at: "06:30",
    adjusted: true,
    timing: "early",
    minutes_off: 30,
  });
  assert.equal(t.timingText(early), "30 min early");
  // AC-3: 36.50 at 07:01 isn't adjusted, so there is no estimate and no flag.
  const onTime = reading({ raw: 3650, value: 3650, measured_at: "07:01" });
  assert.equal(t.estimateText(onTime, "07:00", "celsius"), null);
  assert.equal(t.timingText(onTime), null);
});

test("the popup's facts use the day screen's words", () => {
  assert.equal(t.bleedingText("none"), "None");
  assert.equal(t.bleedingText("spotting"), "Spotting");
  assert.equal(t.secretionText("clear_stretchy"), "Clear, stretchy");
  assert.equal(t.secretionText("milky"), "Milky");
  assert.equal(t.disturbanceText("poor_sleep"), "Poor sleep");
  assert.equal(t.disturbanceText("uti"), "UTI");
  assert.equal(t.DISTURBED_NOTE, "Disturbed, so the line skips this reading.");
});

test("the popup's action: show the day, or add one", () => {
  assert.equal(t.actionText(rangeDay()), "Show day");
  assert.equal(
    t.actionText(rangeDay({ entry: entry({ reading: null }) })),
    "Show day",
  );
  assert.equal(t.actionText(rangeDay({ entry: null })), "Add entry");
  assert.equal(t.CLOSE, "Close");
});

// ---- Cycle view's title ----

test("Cycle view's titles and dates (design-brief.md §6.1's table)", () => {
  const page = (changes) => ({
    window: { from: "2026-10-04", to: "2026-10-31" },
    kind: "in_cycle",
    number: 3,
    ended: true,
    open: false,
    part: null,
    ...changes,
  });
  const cases = [
    [page({}), "Cycle 3", "04/10/2026 to 31/10/2026"],
    [
      page({
        number: 4,
        window: { from: "2026-11-01", to: "2026-11-08" },
        ended: false,
        open: true,
      }),
      "Cycle 4",
      "01/11/2026 to today",
    ],
    [
      page({
        number: 4,
        window: { from: "2026-08-31", to: "2026-11-28" },
        part: { from: 61, to: 150 },
      }),
      "Cycle 4, days 61 to 150",
      "31/08/2026 to 28/11/2026",
    ],
    [
      page({ part: { from: 1, to: 1 } }),
      "Cycle 3, day 1",
      "04/10/2026 to 31/10/2026",
    ],
    [
      page({ kind: "unknown", number: null }),
      "Cycle ? (start unknown)",
      "until 31/10/2026",
    ],
    [
      page({ kind: "unknown", number: null, ended: false, open: true }),
      "Cycle ? (start unknown)",
      "until today",
    ],
    // A part of it: the dates are the part's, not the cycle's.
    [
      page({ kind: "unknown", number: null, part: { from: 1, to: 28 } }),
      "Cycle ? (start unknown)",
      "04/10/2026 to 31/10/2026",
    ],
    [
      page({ kind: "outside", number: null }),
      "Before cycle 1",
      "04/10/2026 to 31/10/2026",
    ],
    [
      page({ kind: "outside", number: null, ended: false, open: true }),
      "No cycle yet",
      "04/10/2026 to today",
    ],
    // An earlier part of a long stretch that no start ends.
    [
      page({
        kind: "outside",
        number: null,
        ended: false,
        part: { from: 1, to: 28 },
      }),
      "No cycle yet",
      "04/10/2026 to 31/10/2026",
    ],
  ];
  for (const [p, title, dates] of cases) {
    assert.equal(cycleTitle(p), title);
    assert.equal(cycleDates(p), dates);
  }
});
