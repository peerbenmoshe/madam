// Run by `npm test`. Plain JavaScript for the reason given in date.test.mjs.
// The sentences are docs/design-brief.md §6.5's, word for word.
import assert from "node:assert/strict";
import { test } from "node:test";

const t = await import("./settingsText.ts");
const { OFFLINE, SESSION_REFUSED, TRY_AGAIN } = await import("./authText.ts");

// Her periods as the server sends them, oldest first.
const ONLY_ONBOARDING = [{ from: null, to: null, time: "07:00" }];
// fam-rules §12.8's history: 07:00, then 07:15 from 1 February, then 06:30
// from 1 April.
const THREE = [
  { from: null, to: "2026-01-31", time: "07:00" },
  { from: "2026-02-01", to: "2026-03-31", time: "07:15" },
  { from: "2026-04-01", to: null, time: "06:30" },
];
// A change starting tomorrow, the 14th, as the device sees it.
const TOMORROW = [
  { from: null, to: "2026-12-13", time: "07:00" },
  { from: "2026-12-14", to: null, time: "06:30" },
];
const TODAY = "2026-12-13";

test("the line under the time, by case (design-brief §6.5)", () => {
  assert.equal(
    t.sinceLine(ONLY_ONBOARDING, TODAY),
    "Readings taken earlier or later are adjusted to this time.",
  );
  assert.equal(
    t.sinceLine(THREE, TODAY),
    "Since Wednesday 01/04/2026. Readings taken earlier or later are adjusted to this time.",
  );
  assert.equal(
    t.sinceLine(TOMORROW, TODAY),
    "From Monday 14/12/2026. Until then, 07:00.",
  );
  // A change starting today has started.
  assert.equal(
    t.sinceLine(TOMORROW, "2026-12-14"),
    "Since Monday 14/12/2026. Readings taken earlier or later are adjusted to this time.",
  );
});

test("the time in effect is the latest's, even before it starts", () => {
  assert.equal(t.current(TOMORROW).time, "06:30");
  assert.equal(t.current(ONLY_ONBOARDING).time, "07:00");
  assert.throws(() => t.current([]));
});

test("a change can be undone; onboarding's time can't", () => {
  assert.equal(t.hasChange(ONLY_ONBOARDING), false);
  assert.equal(t.hasChange(THREE), true);
  assert.equal(t.startsLater(THREE, TODAY), false);
  assert.equal(t.startsLater(TOMORROW, TODAY), true);
  assert.equal(t.startsLater(TOMORROW, "2026-12-14"), false);
  assert.equal(t.startsLater(ONLY_ONBOARDING, TODAY), false);
});

test("Earlier: every period but the latest, newest first", () => {
  assert.deepEqual(t.earlierLines(ONLY_ONBOARDING), []);
  assert.deepEqual(t.earlierLines(THREE), [
    "07:15, 01/02/2026 to 31/03/2026",
    "07:00, until 31/01/2026",
  ]);
});

test("the undo question names what goes and what applies again", () => {
  assert.equal(
    t.undoQuestion(THREE),
    "Undo the change to 06:30? From 01/04/2026, readings are adjusted to 07:15 again.",
  );
  assert.equal(
    t.undoQuestion(TOMORROW),
    "Undo the change to 06:30? From 14/12/2026, readings are adjusted to 07:00 again.",
  );
  assert.throws(() => t.undoQuestion(ONLY_ONBOARDING));
  assert.equal(t.UNDO_CHANGE, "Undo this change");
  assert.equal(t.KEEP_IT, "Keep it");
  assert.equal(t.UNDO_IT, "Undo it");
  assert.equal(t.CHANGE_UNDONE, "Change undone");
});

test("the form: its label, its earliest date, and the sentence", () => {
  assert.equal(t.lastDayLabel(THREE), "Last day of 06:30");
  assert.equal(t.earliestLastDay(THREE), "2026-04-01");
  assert.equal(t.earliestLastDay(ONLY_ONBOARDING), "2000-01-01");
  assert.equal(
    t.changeSentence(
      { time: "07:15", lastDate: "2026-04-01" },
      ONLY_ONBOARDING,
    ),
    "From Thursday 02/04/2026, readings are adjusted to 07:15.",
  );
  // Not until both are filled, and never for the time already in effect.
  assert.equal(t.changeSentence({ time: "07:15", lastDate: "" }, THREE), null);
  assert.equal(
    t.changeSentence({ time: "", lastDate: "2026-04-01" }, THREE),
    null,
  );
  assert.equal(
    t.changeSentence({ time: "06:30", lastDate: "2026-04-05" }, THREE),
    null,
  );
  assert.equal(t.NEW_TIME, "New time");
  assert.equal(t.SAVE_CHANGE, "Save change");
  assert.equal(t.CANCEL, "Cancel");
  assert.equal(t.TIME_CHANGED, "Measurement time changed");
  assert.equal(t.CHANGE_TIME, "Change measurement time");
});

test("the form's problems: the same time at once, a missing answer once tried", () => {
  const same = { time: "06:30", lastDate: "" };
  assert.deepEqual(t.changeProblems(same, THREE, false), {
    time: "That's already your measurement time.",
  });
  assert.deepEqual(
    t.changeProblems({ time: "", lastDate: "" }, THREE, false),
    {},
  );
  assert.deepEqual(t.changeProblems({ time: "", lastDate: "" }, THREE, true), {
    time: "Pick a time.",
    lastDate: "Pick a date.",
  });
  assert.deepEqual(
    t.changeProblems({ time: "07:00", lastDate: "2026-04-03" }, THREE, true),
    {},
  );
});

test("a refused change, in her words", () => {
  const f = (status, code, field) =>
    t.changeFailure({ status, code, field }, THREE);
  assert.deepEqual(f(0), { kind: "message", message: OFFLINE });
  assert.deepEqual(f(401, "unauthorized"), {
    kind: "message",
    message: SESSION_REFUSED,
  });
  assert.deepEqual(f(409, "not_onboarded"), { kind: "notOnboarded" });
  assert.deepEqual(f(409, "same_time", "time"), {
    kind: "message",
    field: "time",
    message: "That's already your measurement time.",
  });
  assert.deepEqual(f(422, "date_in_future", "last_date"), {
    kind: "message",
    field: "lastDate",
    message: "That date is in the future. Check the date on your device.",
  });
  assert.deepEqual(f(422, "date_too_early", "last_date"), {
    kind: "message",
    field: "lastDate",
    message: "Pick 01/01/2000 or a later date.",
  });
  assert.deepEqual(f(409, "before_current_period", "last_date"), {
    kind: "readAgain",
    message: "Pick 01/04/2026 or a later date.",
  });
  assert.deepEqual(f(500, "internal"), { kind: "message", message: TRY_AGAIN });
  assert.deepEqual(f(422, "invalid_value", "time"), {
    kind: "message",
    message: TRY_AGAIN,
  });
});

test("a refused undo or unit, in her words", () => {
  assert.deepEqual(t.undoFailure({ status: 0 }), {
    kind: "message",
    message: OFFLINE,
  });
  assert.deepEqual(t.undoFailure({ status: 409, code: "not_latest" }), {
    kind: "readAgain",
    message: TRY_AGAIN,
  });
  assert.deepEqual(t.undoFailure({ status: 404, code: "not_found" }), {
    kind: "readAgain",
    message: TRY_AGAIN,
  });
  assert.deepEqual(t.undoFailure({ status: 409, code: "not_onboarded" }), {
    kind: "notOnboarded",
  });
  assert.deepEqual(t.unitFailure({ status: 0 }), {
    kind: "message",
    message: "Can't reach the server. Check your connection and try again.",
  });
  assert.deepEqual(t.unitFailure({ status: 500 }), {
    kind: "message",
    message: TRY_AGAIN,
  });
});

test("a refused deletion, in her words (design-brief §6.5)", () => {
  // Her data erased, her login not.
  assert.deepEqual(
    t.deleteFailure({ status: 502, code: "identity_not_deleted" }),
    {
      kind: "loginLeft",
      message:
        "Your entries are erased, but your login couldn't be removed just now.",
    },
  );
  // No answer: nothing was sent.
  assert.deepEqual(t.deleteFailure({ status: 0 }), {
    kind: "message",
    message: "Nothing was deleted. Check your connection and try again.",
  });
  assert.deepEqual(t.deleteFailure({ status: 401, code: "unauthorized" }), {
    kind: "message",
    message: SESSION_REFUSED,
  });
  // The server failed before its commit, or couldn't check the token.
  for (const failure of [
    { status: 500, code: "internal" },
    { status: 503, code: "auth_unavailable" },
  ]) {
    assert.deepEqual(t.deleteFailure(failure), {
      kind: "message",
      message: "Nothing was deleted. Try again.",
    });
  }
  // Not known: a gateway's 502 or 504 could come after the commit.
  for (const failure of [
    { status: 502 },
    { status: 504 },
    { status: -1 },
    { status: 404, code: "not_found" },
  ]) {
    assert.deepEqual(t.deleteFailure(failure), {
      kind: "message",
      message: TRY_AGAIN,
    });
  }
});

test("the other words", () => {
  assert.equal(t.SETTINGS, "Settings");
  assert.equal(t.UNITS, "Units");
  assert.deepEqual(
    t.UNIT_OPTIONS.map((o) => o.label),
    ["°C", "°F"],
  );
  assert.equal(t.MEASUREMENT_TIME, "Measurement time");
  assert.equal(t.EARLIER, "Earlier");
  assert.equal(t.ACCOUNT, "Account");
  assert.equal(t.SIGNED_IN_AS, "Signed in as");
  // The delete button, its note and its question (design-brief §6.5).
  assert.equal(t.DELETE_ACCOUNT, "Delete account");
  assert.equal(
    t.DELETE_ACCOUNT_NOTE,
    "Deleting your account erases every entry and cycle. It can't be undone.",
  );
  assert.equal(
    t.DELETE_ACCOUNT_QUESTION,
    "Delete your account? Your entries, cycles and settings are erased, and so is your login. This can't be undone.",
  );
  assert.equal(t.KEEP_ACCOUNT, "Keep my account");
  assert.equal(t.DELETE_EVERYTHING, "Delete everything");
  assert.equal(t.ACCOUNT_DELETED, "Account deleted");
});
