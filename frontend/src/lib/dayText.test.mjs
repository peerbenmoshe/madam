// Run by `npm test`. Plain JavaScript for the reason given in date.test.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";

const {
  AMOUNT_OPTIONS,
  CYCLE_START_REMOVED,
  CYCLE_START_SAVED,
  DELETE,
  DELETED,
  DESCRIPTION_TOO_LONG,
  DISTURBANCE_OPTIONS,
  FIRMNESS_OPTIONS,
  INTERCOURSE_OPTIONS,
  POSITION_OPTIONS,
  SENSATION_OPTIONS,
  SYMPTOM_OPTIONS,
  amountFrom,
  amountText,
  cycleLine,
  cycleStartMessage,
  deleteQuestion,
  hasExtraValues,
  NO_ENTRY_YET,
  SAVED,
  savedMessage,
  NOTES_TOO_LONG,
  TEMPERATURE_IMPOSSIBLE,
  TEMPERATURE_IMPOSSIBLE_F,
  TEMPERATURE_NOT_A_NUMBER,
  TEMPERATURE_NOT_A_NUMBER_F,
  temperatureExample,
  unitSymbolOf,
  TIME_NEEDED,
  TITLE_TODAY,
  dateProblem,
  dayBody,
  dayFailure,
  dayFormFrom,
  dayProblems,
  dayTitle,
  liveLine,
  otherDayNotice,
  questionFor,
} = await import("./dayText.ts");
const { OFFLINE, SESSION_REFUSED, TRY_AGAIN } = await import("./authText.ts");

// Every field filled in, as the server answers it.
const FULL_ENTRY = {
  temperature: { hundredths: 3662, unit: "celsius" },
  measured_at: "07:45",
  bleeding: "spotting",
  secretion_category: "clear_stretchy",
  sensation: "wet",
  secretion_amount: 2,
  secretion_description: "clear, stretches",
  cervix_firmness: "soft",
  cervix_position: "high_open",
  disturbances: ["alcohol", "poor_sleep"],
  symptoms: ["bloating", "pms"],
  intercourse: "protected",
  notes: "line one\nline two",
};
// 14/11/2026: day 14 of cycle 4, not a start, and nothing suggested.
const QUIET = {
  day: { kind: "in_cycle", number: 4, day: 14 },
  is_start: false,
  start_number: 5,
  suggest_if_bleeding: false,
};
const FULL_DAY = {
  date: "2026-11-14",
  fixed_time: "07:00",
  unit: "celsius",
  entry: FULL_ENTRY,
  cycle: QUIET,
};
const EMPTY_DAY = {
  date: "2026-11-14",
  fixed_time: "06:30",
  unit: "celsius",
  entry: null,
  cycle: QUIET,
};
// The same day, as a cycle start.
const STARTS = {
  ...QUIET,
  day: { ...QUIET.day, day: 1 },
  is_start: true,
  start_number: 4,
};

test("a day with no entry is a blank form, measured at her usual time", () => {
  assert.deepEqual(dayFormFrom(EMPTY_DAY), {
    unit: "celsius",
    temperature: "",
    measuredAt: "06:30",
    bleeding: "none",
    secretionCategory: null,
    disturbances: [],
    notes: "",
    sensation: null,
    secretionAmount: null,
    secretionDescription: "",
    cervixFirmness: null,
    cervixPosition: null,
    symptoms: [],
    intercourse: null,
    cycleStart: false,
  });
});

test("the switch starts at what the server stores", () => {
  assert.equal(dayFormFrom(EMPTY_DAY).cycleStart, false);
  assert.equal(dayFormFrom({ ...EMPTY_DAY, cycle: STARTS }).cycleStart, true);
  assert.equal(dayFormFrom({ ...FULL_DAY, cycle: STARTS }).cycleStart, true);
});

test("an entry fills the form, its temperature with two decimals", () => {
  const form = dayFormFrom(FULL_DAY);
  assert.equal(form.temperature, "36.62");
  assert.equal(form.measuredAt, "07:45"); // its own time, not the usual one
  assert.equal(form.bleeding, "spotting");
  assert.equal(form.notes, "line one\nline two");
  assert.equal(
    dayFormFrom({
      ...FULL_DAY,
      entry: {
        ...FULL_ENTRY,
        temperature: { hundredths: 3660, unit: "celsius" },
      },
    }).temperature,
    "36.60",
  );
});

test("an entry without a temperature starts its time at the usual one", () => {
  const day = {
    ...FULL_DAY,
    entry: { ...FULL_ENTRY, temperature: null, measured_at: null },
  };
  const form = dayFormFrom(day);
  assert.equal(form.temperature, "");
  assert.equal(form.measuredAt, "07:00");
});

// Saving replaces the whole entry. So every field the screen doesn't show
// yet must go back exactly as it came, or saving would wipe it.
test("an entry read, untouched and saved goes back exactly as it came", () => {
  assert.deepEqual(dayBody(dayFormFrom(FULL_DAY), [], FULL_DAY), {
    entry: FULL_ENTRY,
    cycle_start: false,
    confirmed: [],
  });
  const bare = {
    temperature: null,
    measured_at: null,
    bleeding: "none",
    secretion_category: null,
    sensation: null,
    secretion_amount: null,
    secretion_description: null,
    cervix_firmness: null,
    cervix_position: null,
    disturbances: [],
    symptoms: [],
    intercourse: null,
    notes: null,
  };
  assert.deepEqual(
    dayBody(dayFormFrom({ ...EMPTY_DAY, entry: bare }), [], {
      ...EMPTY_DAY,
      entry: bare,
    }).entry,
    bare,
  );
});

test("a blank form becomes an entry with nothing but bleeding None", () => {
  const body = dayBody(dayFormFrom(EMPTY_DAY), ["no_temperature"], EMPTY_DAY);
  assert.deepEqual(body, {
    entry: {
      temperature: null,
      measured_at: null, // not the usual time: no reading, no time
      bleeding: "none",
      secretion_category: null,
      sensation: null,
      secretion_amount: null,
      secretion_description: null,
      cervix_firmness: null,
      cervix_position: null,
      disturbances: [],
      symptoms: [],
      intercourse: null,
      notes: null,
    },
    cycle_start: false,
    confirmed: ["no_temperature"],
  });
});

test("a typed temperature is sent as hundredths of Celsius, with its time", () => {
  const form = {
    ...dayFormFrom(EMPTY_DAY),
    temperature: "36,6",
    measuredAt: "07:10",
  };
  const { entry } = dayBody(form, [], EMPTY_DAY);
  assert.deepEqual(entry.temperature, { hundredths: 3660, unit: "celsius" });
  assert.equal(entry.measured_at, "07:10");
  // Spaces around it are fine.
  assert.equal(
    dayBody({ ...form, temperature: " 36.62 " }, [], EMPTY_DAY).entry
      .temperature.hundredths,
    3662,
  );
});

test("empty text is sent as nothing, and text is sent as typed", () => {
  const form = { ...dayFormFrom(EMPTY_DAY), notes: "  two\nlines  " };
  assert.equal(dayBody(form, [], EMPTY_DAY).entry.notes, "  two\nlines  ");
  assert.equal(
    dayBody({ ...form, notes: "" }, [], EMPTY_DAY).entry.notes,
    null,
  );
});

test("dayBody refuses a temperature that isn't a number", () => {
  assert.throws(() =>
    dayBody({ ...dayFormFrom(EMPTY_DAY), temperature: "36." }, [], EMPTY_DAY),
  );
});

// The switch travels with every save, as what she sees: on or off.
test("the switch goes with the entry, on or off", () => {
  const form = dayFormFrom(FULL_DAY);
  assert.deepEqual(dayBody({ ...form, cycleStart: true }, [], FULL_DAY), {
    entry: FULL_ENTRY,
    cycle_start: true,
    confirmed: [],
  });
  // On a start, turned off, with the entry.
  const start = { ...FULL_DAY, cycle: STARTS };
  const body = dayBody({ ...dayFormFrom(start), cycleStart: false }, [], start);
  assert.equal(body.cycle_start, false);
  assert.deepEqual(body.entry, FULL_ENTRY);
});

// tech-stack.md §8: on a day without an entry, a flipped switch and
// nothing else saves the start alone, with no entry and so no question.
test("a flipped switch on a blank day without an entry is sent alone", () => {
  const on = dayBody(
    { ...dayFormFrom(EMPTY_DAY), cycleStart: true },
    [],
    EMPTY_DAY,
  );
  assert.deepEqual(on, { cycle_start: true, confirmed: [] });
  assert.equal("entry" in on, false);
  // A start turned off, the same way.
  const start = { ...EMPTY_DAY, cycle: STARTS };
  assert.deepEqual(
    dayBody({ ...dayFormFrom(start), cycleStart: false }, [], start),
    { cycle_start: false, confirmed: [] },
  );
  // A time moved without a temperature is never saved, so it is still
  // nothing.
  assert.deepEqual(
    dayBody(
      { ...dayFormFrom(EMPTY_DAY), cycleStart: true, measuredAt: "09:15" },
      [],
      EMPTY_DAY,
    ),
    { cycle_start: true, confirmed: [] },
  );
});

test("anything else on the form sends the entry with the switch", () => {
  const flipped = { ...dayFormFrom(EMPTY_DAY), cycleStart: true };
  for (const [what, change] of [
    ["a temperature", { temperature: "36.50" }],
    ["bleeding", { bleeding: "bleeding" }],
    ["spotting", { bleeding: "spotting" }],
    ["a secretion", { secretionCategory: "milky" }],
    ["a disturbance", { disturbances: ["travel"] }],
    ["notes", { notes: "x" }],
    ["an extra answer", { sensation: "dry" }],
    ["a description", { secretionDescription: "x" }],
    ["a symptom", { symptoms: ["pms"] }],
    ["intercourse", { intercourse: "none" }],
  ]) {
    const body = dayBody({ ...flipped, ...change }, [], EMPTY_DAY);
    assert.ok(body.entry, what);
    assert.equal(body.cycle_start, true, what);
  }
  // An untouched blank day still saves an entry, and is asked about it,
  // whatever the switch shows: it wasn't flipped.
  const start = { ...EMPTY_DAY, cycle: STARTS };
  assert.ok(dayBody(dayFormFrom(EMPTY_DAY), [], EMPTY_DAY).entry);
  assert.ok(dayBody(dayFormFrom(start), [], start).entry);
  // A day with an entry always sends it, even with every answer cleared:
  // the start alone would leave the old entry as it was.
  const cleared = { ...dayFormFrom(EMPTY_DAY), cycleStart: true };
  assert.deepEqual(
    dayBody(cleared, [], FULL_DAY).entry,
    dayBody(dayFormFrom(EMPTY_DAY), [], EMPTY_DAY).entry,
  );
  // A day with an entry always sends it: a flipped switch alone would
  // otherwise need its own rule for what the entry becomes.
  assert.deepEqual(
    dayBody({ ...dayFormFrom(FULL_DAY), cycleStart: true }, [], FULL_DAY).entry,
    FULL_ENTRY,
  );
});

test("the toast names what was saved", () => {
  const blank = dayFormFrom(EMPTY_DAY);
  assert.equal(savedMessage(dayBody(blank, [], EMPTY_DAY)), SAVED);
  assert.equal(SAVED, "Entry saved");
  assert.equal(
    savedMessage(dayBody({ ...blank, cycleStart: true }, [], EMPTY_DAY)),
    "Cycle start saved",
  );
  const start = { ...EMPTY_DAY, cycle: STARTS };
  assert.equal(
    savedMessage(
      dayBody({ ...dayFormFrom(start), cycleStart: false }, [], start),
    ),
    "Cycle start removed",
  );
  // An entry saved with a start is still an entry saved.
  assert.equal(
    savedMessage(
      dayBody({ ...blank, cycleStart: true, notes: "x" }, [], EMPTY_DAY),
    ),
    SAVED,
  );
});

test("a Fahrenheit entry isn't shown with °C beside it", () => {
  assert.throws(() =>
    dayFormFrom({
      ...FULL_DAY,
      entry: {
        ...FULL_ENTRY,
        temperature: { hundredths: 9791, unit: "fahrenheit" },
      },
    }),
  );
});

test("dayProblems says only what the page can know", () => {
  const blank = dayFormFrom(EMPTY_DAY);
  // No temperature is a question for the server, not a problem here.
  assert.deepEqual(dayProblems(blank), {});
  assert.deepEqual(dayProblems({ ...blank, temperature: "36." }), {
    temperature: TEMPERATURE_NOT_A_NUMBER,
  });
  assert.deepEqual(dayProblems({ ...blank, temperature: "36.625" }), {
    temperature: TEMPERATURE_NOT_A_NUMBER,
  });
  assert.deepEqual(dayProblems({ ...blank, temperature: "19.99" }), {
    temperature: TEMPERATURE_IMPOSSIBLE,
  });
  assert.deepEqual(dayProblems({ ...blank, temperature: "50.01" }), {
    temperature: TEMPERATURE_IMPOSSIBLE,
  });
  // 34.20 is unusual, and that is the server's question, not a problem.
  assert.deepEqual(dayProblems({ ...blank, temperature: "34.20" }), {});
  assert.deepEqual(dayProblems({ ...blank, temperature: "20.00" }), {});
  assert.deepEqual(dayProblems({ ...blank, temperature: "50" }), {});
  // A time is needed only with a temperature.
  assert.deepEqual(dayProblems({ ...blank, measuredAt: "" }), {});
  assert.deepEqual(
    dayProblems({ ...blank, temperature: "36.6", measuredAt: "" }),
    {
      measuredAt: TIME_NEEDED,
    },
  );
});

test("the date box can open today and earlier days, back to 01/01/2000", () => {
  const today = "2026-11-15";
  assert.equal(dateProblem("2026-11-15", today), null);
  assert.equal(dateProblem("2000-01-01", today), null);
  assert.equal(
    dateProblem("2026-11-16", today),
    "Pick a date from 01/01/2000 to 15/11/2026.",
  );
  assert.equal(
    dateProblem("1999-12-31", today),
    "Pick a date from 01/01/2000 to 15/11/2026.",
  );
  assert.equal(dateProblem("", today), "Pick a date.");
});

test("the title is Today's entry today, and the date otherwise", () => {
  assert.equal(dayTitle("2026-11-15", "2026-11-15"), TITLE_TODAY);
  assert.equal(dayTitle("2026-11-14", "2026-11-15"), "Saturday 14/11/2026");
  assert.equal(NO_ENTRY_YET, "No entry yet.");
  assert.equal(
    otherDayNotice("2026-11-14", "2026-11-15"),
    "This is the entry for Saturday 14/11/2026. Today is Sunday 15/11/2026.",
  );
});

test("the disturbances are in fam-rules §7's order, all nine", () => {
  assert.deepEqual(
    DISTURBANCE_OPTIONS.map((o) => o.value),
    [
      "alcohol",
      "poor_sleep",
      "illness",
      "medication",
      "travel",
      "vacation",
      "new_thermometer",
      "uti",
      "yeast_infection",
    ],
  );
});

test("the extra fields' answers are the server's values, symptoms in §7's order", () => {
  const values = (options) => options.map((o) => o.value);
  assert.deepEqual(values(SENSATION_OPTIONS), ["dry", "creamy", "wet"]);
  assert.deepEqual(values(FIRMNESS_OPTIONS), ["firm", "soft"]);
  assert.deepEqual(values(POSITION_OPTIONS), ["high_open", "low_closed"]);
  assert.deepEqual(values(SYMPTOM_OPTIONS), [
    "breast_tenderness",
    "bloating",
    "pms",
  ]);
  assert.deepEqual(values(INTERCOURSE_OPTIONS), [
    "none",
    "protected",
    "unprotected",
  ]);
  assert.deepEqual(values(AMOUNT_OPTIONS), ["1", "2", "3"]);
});

test("the amount travels as a number and is chosen as text", () => {
  for (const n of [1, 2, 3]) {
    assert.equal(amountText(n), String(n));
    assert.equal(amountFrom(String(n)), n);
  }
  assert.equal(amountText(null), null);
  assert.equal(amountFrom(null), null);
  // No button for it: none shows chosen.
  assert.equal(amountText(0), null);
  assert.equal(amountText(4), null);
});

test("Show all fields starts open only when something under it is said", () => {
  const blank = dayFormFrom(EMPTY_DAY);
  assert.equal(hasExtraValues(blank), false);
  // The quick section's own fields don't open it.
  assert.equal(
    hasExtraValues({
      ...blank,
      temperature: "36.5",
      bleeding: "bleeding",
      secretionCategory: "milky",
      disturbances: ["alcohol"],
      notes: "x",
    }),
    false,
  );
  // Each extra field alone does.
  for (const change of [
    { sensation: "dry" },
    { secretionAmount: 1 },
    { secretionDescription: "x" },
    { cervixFirmness: "firm" },
    { cervixPosition: "low_closed" },
    { symptoms: ["pms"] },
    { intercourse: "none" },
  ]) {
    assert.equal(
      hasExtraValues({ ...blank, ...change }),
      true,
      JSON.stringify(change),
    );
  }
  assert.equal(hasExtraValues(dayFormFrom(FULL_DAY)), true);
});

test("the delete question, in the words of design-brief §6.3", () => {
  assert.deepEqual(deleteQuestion("2026-11-14"), {
    question: "Delete the entry for 14/11/2026? This can't be undone.",
    yes: "Delete entry",
    no: "Keep it",
  });
  assert.equal(DELETE, "Delete entry");
  assert.equal(DELETED, "Entry deleted");
});

// What GET says about a day's cycle (backend/internal/api/day_cycle.go).
// 08/11/2026 is day 8 of cycle 4, and a start on it would begin cycle 5.
const IN_CYCLE = {
  day: { kind: "in_cycle", number: 4, day: 8 },
  is_start: false,
  start_number: 5,
  suggest_if_bleeding: true,
};
// 01/11/2026 starts cycle 4.
const A_START = {
  day: { kind: "in_cycle", number: 4, day: 1 },
  is_start: true,
  start_number: 4,
  suggest_if_bleeding: false,
};

test("the line under the title, in the words of design-brief §6.3", () => {
  assert.equal(cycleLine(IN_CYCLE), "Cycle 4, day 8");
  assert.equal(
    cycleLine({ ...IN_CYCLE, day: { kind: "unknown" }, start_number: 1 }),
    "Cycle ? (start unknown), day ?",
  );
  // Outside any cycle: no line at all (fam-rules §5.3).
  assert.equal(
    cycleLine({ ...IN_CYCLE, day: { kind: "outside" }, start_number: 1 }),
    null,
  );
});

// design-brief §6.3's table, row by row. The page only compares: whether a
// new cycle is suggested, and its number, are the server's.
test("the switch's message: turned on, on a day that isn't a start", () => {
  const day = { date: "2026-11-08", cycle: IN_CYCLE };
  const will = "Cycle 5 will start on 08/11/2026 when you save.";
  // "Either": whatever Bleeding says.
  for (const bleeding of ["none", "spotting", "bleeding"]) {
    assert.equal(cycleStartMessage(true, bleeding, day), will, bleeding);
  }
  // Before every start, the unknown-start cycle included, it is cycle 1.
  assert.equal(
    cycleStartMessage(true, "none", {
      date: "2025-12-20",
      cycle: { ...IN_CYCLE, day: { kind: "unknown" }, start_number: 1 },
    }),
    "Cycle 1 will start on 20/12/2025 when you save.",
  );
});

test("the switch's message: turned off, on a day that is a start", () => {
  const day = { date: "2026-11-01", cycle: A_START };
  for (const bleeding of ["none", "spotting", "bleeding"]) {
    assert.equal(
      cycleStartMessage(false, bleeding, day),
      "01/11/2026 will no longer start a cycle when you save.",
      bleeding,
    );
  }
});

test("the switch's message: the suggestion, only for Bleeding and only when the server makes it", () => {
  const day = { date: "2026-11-08", cycle: IN_CYCLE };
  // AC-5: Bleeding chosen, and the server says it would suggest.
  assert.equal(
    cycleStartMessage(false, "bleeding", day),
    "You logged bleeding. If your period started on this day, turn this on.",
  );
  // AC-5: Spotting never suggests, and neither does None.
  assert.equal(cycleStartMessage(false, "spotting", day), null);
  assert.equal(cycleStartMessage(false, "none", day), null);
  // AC-6: the server says no (the entry before was bleeding).
  assert.equal(
    cycleStartMessage(false, "bleeding", {
      ...day,
      cycle: { ...IN_CYCLE, suggest_if_bleeding: false },
    }),
    null,
  );
});

test("the switch's message: nothing when the switch says what is stored", () => {
  // On, and already a start: saving changes nothing about it.
  for (const bleeding of ["none", "spotting", "bleeding"]) {
    assert.equal(
      cycleStartMessage(true, bleeding, { date: "2026-11-01", cycle: A_START }),
      null,
      bleeding,
    );
  }
});

test("the toasts of a start saved on its own, by design-brief §7's rule", () => {
  assert.equal(CYCLE_START_SAVED, "Cycle start saved");
  assert.equal(CYCLE_START_REMOVED, "Cycle start removed");
});

test("the delete question says that a start stays", () => {
  assert.deepEqual(deleteQuestion("2026-11-01", A_START), {
    question:
      "Delete the entry for 01/11/2026? This can't be undone. Cycle 4 still starts on this day.",
    yes: "Delete entry",
    no: "Keep it",
  });
  // Not a start, or not known: as before.
  assert.equal(
    deleteQuestion("2026-11-08", IN_CYCLE).question,
    "Delete the entry for 08/11/2026? This can't be undone.",
  );
});

test("the three questions, in the words of design-brief §7", () => {
  const form = { ...dayFormFrom(EMPTY_DAY), temperature: "34,2" };
  assert.deepEqual(questionFor("no_temperature", form), {
    name: "no_temperature",
    question: "Save without a temperature?",
    yes: "Save without",
    no: "Add a temperature",
    field: "temperature",
  });
  // AC-14's own example.
  assert.deepEqual(questionFor("unusual_temperature", form), {
    name: "unusual_temperature",
    question: "34.20 °C is unusual. Is it correct?",
    yes: "Yes, save it",
    no: "No, fix it",
    field: "temperature",
  });
  // AC-7.
  assert.deepEqual(questionFor("bleeding_stopped", form), {
    name: "bleeding_stopped",
    question: "Did bleeding stop?",
    yes: "Yes, it stopped",
    no: "No",
    // "No" goes back to the chosen Bleeding button.
    field: "bleeding",
  });
});

test("dayFailure: what each answer of the server means for her", () => {
  const read = (status, code, field) => dayFailure({ status, code, field });
  assert.deepEqual(read(409, "no_temperature", "temperature"), {
    kind: "ask",
    name: "no_temperature",
  });
  assert.deepEqual(read(409, "unusual_temperature", "temperature"), {
    kind: "ask",
    name: "unusual_temperature",
  });
  assert.deepEqual(read(409, "bleeding_stopped", "bleeding"), {
    kind: "ask",
    name: "bleeding_stopped",
  });
  assert.deepEqual(read(409, "not_onboarded"), { kind: "notOnboarded" });
  assert.deepEqual(read(422, "temperature_out_of_range", "temperature"), {
    kind: "message",
    field: "temperature",
    message: TEMPERATURE_IMPOSSIBLE,
  });
  assert.deepEqual(read(422, "date_in_future", "date"), {
    kind: "message",
    field: "date",
    message: "That date is in the future. Check the date on your device.",
  });
  assert.deepEqual(read(422, "date_too_early", "date"), {
    kind: "message",
    field: "date",
    message: "Pick 01/01/2000 or a later date.",
  });
  assert.deepEqual(read(422, "invalid_time", "measured_at"), {
    kind: "message",
    field: "measuredAt",
    message: TIME_NEEDED,
  });
  assert.deepEqual(read(422, "missing_field", "measured_at"), {
    kind: "message",
    field: "measuredAt",
    message: TIME_NEEDED,
  });
  assert.deepEqual(read(422, "too_long", "notes"), {
    kind: "message",
    field: "notes",
    message: NOTES_TOO_LONG,
  });
  assert.deepEqual(read(422, "too_long", "secretion_description"), {
    kind: "message",
    field: "secretionDescription",
    message: DESCRIPTION_TOO_LONG,
  });
  assert.deepEqual(read(0), { kind: "message", message: OFFLINE });
  assert.deepEqual(read(401, "unauthorized"), {
    kind: "message",
    message: SESSION_REFUSED,
  });
  // Anything she can't correct is "try again", and never the server's words.
  for (const [status, code, field] of [
    [500, "internal"],
    [400, "bad_request", "bleeding"],
    [422, "invalid_value", "disturbances"],
    [422, "invalid_date", "date"],
    [409, "already_onboarded"],
    [413, "too_large"],
    [503, "auth_unavailable"],
    [502],
    [-1],
  ]) {
    assert.deepEqual(
      read(status, code, field),
      { kind: "message", message: TRY_AGAIN },
      `${status} ${code}`,
    );
  }
});

// The live line: design-brief §6.3's five sentences, with fixed 07:00.
test("liveLine: no temperature yet", () => {
  assert.deepEqual(
    liveLine(
      { unit: "celsius", temperature: "", measuredAt: "07:00" },
      "07:00",
    ),
    {
      before: "Your usual time is 07:00.",
    },
  );
  assert.deepEqual(
    liveLine(
      { unit: "celsius", temperature: "", measuredAt: "07:45" },
      "07:00",
    ),
    {
      before: "Measured 45 min late. The value will be adjusted to 07:00.",
    },
  );
  assert.deepEqual(
    liveLine(
      { unit: "celsius", temperature: "", measuredAt: "06:30" },
      "07:00",
    ),
    {
      before: "Measured 30 min early. The value will be adjusted to 07:00.",
    },
  );
  // Half-typed, or impossible: the same as no temperature.
  for (const temperature of ["36.", "abc", "12", "19.99"]) {
    assert.deepEqual(
      liveLine({ unit: "celsius", temperature, measuredAt: "07:45" }, "07:00"),
      {
        before: "Measured 45 min late. The value will be adjusted to 07:00.",
      },
      temperature,
    );
  }
});

test("liveLine: a temperature at the usual time, or close enough", () => {
  assert.deepEqual(
    liveLine(
      { unit: "celsius", temperature: "36.70", measuredAt: "07:00" },
      "07:00",
    ),
    {
      before: "Measured at your usual time, so no adjustment.",
    },
  );
  // A cleared time counts as the usual time.
  assert.deepEqual(
    liveLine(
      { unit: "celsius", temperature: "36.70", measuredAt: "" },
      "07:00",
    ),
    {
      before: "Measured at your usual time, so no adjustment.",
    },
  );
  // AC-3 (T3): one minute late rounds away.
  assert.deepEqual(
    liveLine(
      { unit: "celsius", temperature: "36.50", measuredAt: "07:01" },
      "07:00",
    ),
    {
      before: "Measured 1 min late. Too little to change the value.",
    },
  );
});

test("liveLine: what the reading counts as, labelled an estimate", () => {
  // AC-1 (T1): 36.62 at 07:45 counts as 36.55.
  assert.deepEqual(
    liveLine(
      { unit: "celsius", temperature: "36.62", measuredAt: "07:45" },
      "07:00",
    ),
    {
      before: "Measured 45 min late, so it counts as ",
      value: "36.55 °C",
      after: ". That's an estimate.",
    },
  );
  // AC-2 (T2): early adds.
  assert.deepEqual(
    liveLine(
      { unit: "celsius", temperature: "36,4", measuredAt: "06:30" },
      "07:00",
    ),
    {
      before: "Measured 30 min early, so it counts as ",
      value: "36.45 °C",
      after: ". That's an estimate.",
    },
  );
  // The design brief's own example: 36.37 at 07:45 counts as 36.30.
  assert.equal(
    liveLine(
      { unit: "celsius", temperature: "36.37", measuredAt: "07:45" },
      "07:00",
    ).value,
    "36.30 °C",
  );
  // Against her own usual time, not 07:00.
  assert.deepEqual(
    liveLine(
      { unit: "celsius", temperature: "36.62", measuredAt: "06:30" },
      "06:30",
    ),
    {
      before: "Measured at your usual time, so no adjustment.",
    },
  );
});

// ---- in °F (Slice 9, AC-28) ----

// The same day in an account set to °F: the server sends the reading in
// °F, and the box takes one in °F.
const F_DAY = {
  ...FULL_DAY,
  unit: "fahrenheit",
  entry: {
    ...FULL_ENTRY,
    temperature: { hundredths: 9791, unit: "fahrenheit" },
  },
};

test("in °F the form shows the reading as it was typed (F1)", () => {
  const form = dayFormFrom(F_DAY);
  assert.equal(form.unit, "fahrenheit");
  assert.equal(form.temperature, "97.91");
  assert.equal(
    dayFormFrom({ ...EMPTY_DAY, unit: "fahrenheit" }).unit,
    "fahrenheit",
  );
});

test("a reading in another unit than the day's is a bug, and throws", () => {
  assert.throws(() => dayFormFrom({ ...F_DAY, unit: "celsius" }));
  assert.throws(() => dayFormFrom({ ...FULL_DAY, unit: "fahrenheit" }));
});

test("in °F a typed temperature is sent in °F, as typed", () => {
  const form = { ...dayFormFrom(F_DAY), temperature: "98.6" };
  const body = dayBody(form, [], F_DAY);
  assert.deepEqual(body.entry.temperature, {
    hundredths: 9860,
    unit: "fahrenheit",
  });
});

test("dayProblems in °F: 68.00 to 122.00, and the words say °F", () => {
  const f = (temperature) =>
    dayProblems({ ...dayFormFrom(F_DAY), temperature }).temperature;
  assert.equal(f("68.00"), undefined);
  assert.equal(f("122.00"), undefined);
  assert.equal(f("67.99"), TEMPERATURE_IMPOSSIBLE_F);
  assert.equal(f("122.01"), TEMPERATURE_IMPOSSIBLE_F);
  // A Celsius number typed in a °F box is no body temperature in °F.
  assert.equal(f("36.62"), TEMPERATURE_IMPOSSIBLE_F);
  assert.equal(f("97,9."), TEMPERATURE_NOT_A_NUMBER_F);
  assert.equal(
    TEMPERATURE_IMPOSSIBLE_F,
    "That isn't a body temperature. Enter a value between 68.00 and 122.00 °F.",
  );
  assert.equal(
    TEMPERATURE_NOT_A_NUMBER_F,
    "Enter the temperature as a number, like 97.61.",
  );
  // And in °C nothing changed.
  assert.equal(
    dayProblems({ ...dayFormFrom(FULL_DAY), temperature: "97.91" }).temperature,
    TEMPERATURE_IMPOSSIBLE,
  );
  assert.equal(
    dayProblems({ ...dayFormFrom(FULL_DAY), temperature: "x" }).temperature,
    TEMPERATURE_NOT_A_NUMBER,
  );
});

test("the unit's symbol and the box's example", () => {
  assert.equal(unitSymbolOf("celsius"), "°C");
  assert.equal(unitSymbolOf("fahrenheit"), "°F");
  assert.equal(temperatureExample("celsius"), "36.45");
  assert.equal(temperatureExample("fahrenheit"), "97.61");
});

test("liveLine in °F: the value in °F, decided in Celsius (F3)", () => {
  const line = (temperature, measuredAt) =>
    liveLine({ unit: "fahrenheit", temperature, measuredAt }, "07:00");
  // AC-1 typed in °F: 97.92 °F at 07:45 counts as 97.78 °F.
  assert.deepEqual(line("97.92", "07:45"), {
    before: "Measured 45 min late, so it counts as ",
    value: "97.78 °F",
    after: ". That's an estimate.",
  });
  // F3: on paper 94.99 °F, but Celsius says on time.
  assert.deepEqual(line("95.00", "07:03"), {
    before: "Measured 3 min late. Too little to change the value.",
  });
  assert.deepEqual(line("97.92", "07:00"), {
    before: "Measured at your usual time, so no adjustment.",
  });
  // A Celsius number in a °F box counts as no temperature.
  assert.deepEqual(line("36.62", "07:45"), {
    before: "Measured 45 min late. The value will be adjusted to 07:00.",
  });
});

test("the unusual question names the temperature in her unit", () => {
  const ask = questionFor("unusual_temperature", {
    ...dayFormFrom(F_DAY),
    temperature: "94.1",
  });
  assert.equal(ask.question, "94.10 °F is unusual. Is it correct?");
});
