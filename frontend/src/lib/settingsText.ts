// The Settings screen's words (docs/design-brief.md §6.5), and what the
// screen works out from her measurement-time periods to say them. Plain
// functions with no browser and no network, tested in
// settingsText.test.mjs.
//
// The server's own messages are never shown: the page reads only the code
// (docs/tech-stack.md §3).

import { OFFLINE, SESSION_REFUSED, TRY_AGAIN } from "./authText.ts";
import { EARLIEST_DATE, addDays, formatDate, formatDateLong } from "./date.ts";
import { DATE_NEEDED, TIME_NEEDED } from "./dayText.ts";
import type { Unit } from "./temperature.ts";
import { isTimeOfDay } from "./time.ts";

// ---- what travels to and from the server ----

// One measurement-time period, as GET /api/measurement-times sends it,
// oldest first. from is null for onboarding's, which covers every date
// before the first change; to is null for the latest, which never ends.
export type Period = { from: string | null; to: string | null; time: string };
export type Periods = { periods: Period[] };

// The body of POST /api/measurement-times.
export type TimeChange = { last_date: string; time: string };

// ---- the words ----

// The home screen's link, the screen's title, and the way back.
export const SETTINGS = "Settings";

export const UNITS = "Units";
// Heard, not shown: what the two segments choose.
export const UNIT_LABEL = "Temperature unit";
export const UNIT_OPTIONS = [
  { value: "celsius", label: "°C" },
  { value: "fahrenheit", label: "°F" },
] as const satisfies readonly { value: Unit; label: string }[];

export const MEASUREMENT_TIME = "Measurement time";
export const EARLIER = "Earlier";
export const UNDO_CHANGE = "Undo this change";
export const KEEP_IT = "Keep it";
export const UNDO_IT = "Undo it";
export const CHANGE_UNDONE = "Change undone";

export const CHANGE_TIME = "Change measurement time";
export const NEW_TIME = "New time";
export const SAVE_CHANGE = "Save change";
export const CANCEL = "Cancel";
export const TIME_CHANGED = "Measurement time changed";
export const SAME_TIME = "That's already your measurement time.";
// As the day screen says it: the device's date is ahead of every clock on
// Earth, or the screen was open since yesterday.
export const DATE_IN_FUTURE =
  "That date is in the future. Check the date on your device.";

export const ACCOUNT = "Account";
export const SIGNED_IN_AS = "Signed in as";

export const DELETE_ACCOUNT = "Delete account";
export const DELETE_ACCOUNT_NOTE =
  "Deleting your account erases every entry and cycle. It can't be undone.";
export const DELETE_ACCOUNT_QUESTION =
  "Delete your account? Your entries, cycles and settings are erased, and so is your login. This can't be undone.";
export const KEEP_ACCOUNT = "Keep my account";
export const DELETE_EVERYTHING = "Delete everything";
// On the log-in screen, once she is logged out.
export const ACCOUNT_DELETED = "Account deleted";
// Her rows are gone and her login isn't: "Try again" sends the same
// request, which then deletes no row and removes the login.
export const LOGIN_LEFT =
  "Your entries are erased, but your login couldn't be removed just now.";
export const NOTHING_DELETED_OFFLINE =
  "Nothing was deleted. Check your connection and try again.";
export const NOTHING_DELETED = "Nothing was deleted. Try again.";

const ADJUSTED = "Readings taken earlier or later are adjusted to this time.";

// ---- what the periods say ----

// The period in effect: the latest, even before it starts, because the
// latest is what a change is checked against (design-brief §6.5).
export function current(periods: readonly Period[]): Period {
  const latest = periods.at(-1);
  if (latest === undefined) {
    // Onboarding always writes one: no period at all is the server's bug.
    throw new Error("current: no measurement-time period");
  }
  return latest;
}

// Whether the latest period is a change, which "Undo this change" undoes.
// Onboarding's can't be undone.
export function hasChange(periods: readonly Period[]): boolean {
  return current(periods).from !== null;
}

// Whether the latest change starts after the device's today. Then no
// new change can be made: its last day would have to be both on or after
// that start and not after today. She can undo it.
export function startsLater(
  periods: readonly Period[],
  today: string,
): boolean {
  const from = current(periods).from;
  return from !== null && from > today;
}

// The line under the large time.
export function sinceLine(periods: readonly Period[], today: string): string {
  const latest = current(periods);
  if (latest.from === null) {
    return ADJUSTED;
  }
  if (latest.from > today) {
    const before = periods.at(-2);
    return `From ${formatDateLong(latest.from)}. Until then, ${before?.time ?? latest.time}.`;
  }
  return `Since ${formatDateLong(latest.from)}. ${ADJUSTED}`;
}

// "Earlier": every period but the latest, newest first. Empty with one.
export function earlierLines(periods: readonly Period[]): string[] {
  return periods
    .slice(0, -1)
    .reverse()
    .map((p) => {
      // Every period but the latest has an end.
      const to = formatDate(p.to as string);
      return p.from === null
        ? `${p.time}, until ${to}`
        : `${p.time}, ${formatDate(p.from)} to ${to}`;
    });
}

// The question before an undo: what goes, and what applies again.
export function undoQuestion(periods: readonly Period[]): string {
  const latest = current(periods);
  const before = periods.at(-2);
  if (latest.from === null || before === undefined) {
    throw new Error("undoQuestion: there is no change to undo");
  }
  return `Undo the change to ${latest.time}? From ${formatDate(latest.from)}, readings are adjusted to ${before.time} again.`;
}

// ---- the form ----

// The date box's label: the last day of the time in effect.
export function lastDayLabel(periods: readonly Period[]): string {
  return `Last day of ${current(periods).time}`;
}

// The earliest last day she may pick: the current period's start, or the
// app's earliest date for onboarding's (fam-rules §4).
export function earliestLastDay(periods: readonly Period[]): string {
  return current(periods).from ?? EARLIEST_DATE;
}

export type ChangeForm = { time: string; lastDate: string };

// What is wrong with the form before it is sent. The same time is said at
// once; a missing answer only once Save was tried.
export function changeProblems(
  form: ChangeForm,
  periods: readonly Period[],
  tried: boolean,
): { time?: string; lastDate?: string } {
  const problems: { time?: string; lastDate?: string } = {};
  if (isTimeOfDay(form.time) && form.time === current(periods).time) {
    problems.time = SAME_TIME;
  } else if (tried && !isTimeOfDay(form.time)) {
    problems.time = TIME_NEEDED;
  }
  if (tried && form.lastDate === "") {
    problems.lastDate = DATE_NEEDED;
  }
  return problems;
}

// With both answers filled and nothing wrong, what saving will do. Null
// otherwise. A last day in the past shows here that saving re-adjusts
// readings already logged.
export function changeSentence(
  form: ChangeForm,
  periods: readonly Period[],
): string | null {
  if (
    !isTimeOfDay(form.time) ||
    form.lastDate === "" ||
    form.time === current(periods).time
  ) {
    return null;
  }
  return `From ${formatDateLong(addDays(form.lastDate, 1))}, readings are adjusted to ${form.time}.`;
}

// ---- what the server's refusals mean for her ----

export type SettingsFailure =
  | { kind: "notOnboarded" }
  | { kind: "message"; message: string; field?: "time" | "lastDate" }
  // The periods changed elsewhere (another device): read them again.
  | { kind: "readAgain"; message: string };

function common(failure: { status: number; code?: string }) {
  if (failure.status === 0) {
    return { kind: "message", message: OFFLINE } as const;
  }
  if (failure.status === 401) {
    return { kind: "message", message: SESSION_REFUSED } as const;
  }
  if (failure.code === "not_onboarded") {
    return { kind: "notOnboarded" } as const;
  }
  return null;
}

// changeFailure reads a refused POST /api/measurement-times.
export function changeFailure(
  failure: { status: number; code?: string; field?: string },
  periods: readonly Period[],
): SettingsFailure {
  const known = common(failure);
  if (known !== null) {
    return known;
  }
  switch (failure.code) {
    case "same_time":
      return { kind: "message", field: "time", message: SAME_TIME };
    case "date_in_future":
      return { kind: "message", field: "lastDate", message: DATE_IN_FUTURE };
    case "date_too_early":
      return {
        kind: "message",
        field: "lastDate",
        message: `Pick ${formatDate(EARLIEST_DATE)} or a later date.`,
      };
    case "before_current_period":
      // Another device made a change since this screen read the periods:
      // the words are about what this screen knows, and it reads again.
      return {
        kind: "readAgain",
        message: `Pick ${formatDate(earliestLastDay(periods))} or a later date.`,
      };
  }
  return { kind: "message", message: TRY_AGAIN };
}

// undoFailure reads a refused DELETE /api/measurement-times/{from}. A 404
// or 409 means the change is gone or another followed it, from another
// device: the screen reads again.
export function undoFailure(failure: {
  status: number;
  code?: string;
}): SettingsFailure {
  const known = common(failure);
  if (known !== null) {
    return known;
  }
  if (failure.status === 404 || failure.status === 409) {
    return { kind: "readAgain", message: TRY_AGAIN };
  }
  return { kind: "message", message: TRY_AGAIN };
}

// unitFailure reads a refused PATCH /api/me. The control goes back to the
// unit she had, with this under it.
export function unitFailure(failure: {
  status: number;
  code?: string;
}): SettingsFailure {
  return common(failure) ?? { kind: "message", message: TRY_AGAIN };
}

// deleteFailure reads a refused DELETE /api/me (docs/tech-stack.md §4).
// loginLeft: her data is erased and her login isn't, so the question gives
// way to the message and "Try again". Otherwise a message under "Delete
// account". It says "Nothing was deleted" only when that is known: no
// answer at all (the request never left, as design-brief §6.5 has it), a
// token refused, or the server's own failure before anything committed.
// Any other answer, a gateway's 502 without our code say, could have come
// after the commit, so it says only "try again", which is safe either way:
// a second request deletes what is left.
export type DeleteFailure =
  { kind: "loginLeft"; message: string } | { kind: "message"; message: string };

export function deleteFailure(failure: {
  status: number;
  code?: string;
}): DeleteFailure {
  if (failure.status === 502 && failure.code === "identity_not_deleted") {
    return { kind: "loginLeft", message: LOGIN_LEFT };
  }
  if (failure.status === 0) {
    return { kind: "message", message: NOTHING_DELETED_OFFLINE };
  }
  if (failure.status === 401) {
    return { kind: "message", message: SESSION_REFUSED };
  }
  if (failure.code === "internal" || failure.code === "auth_unavailable") {
    return { kind: "message", message: NOTHING_DELETED };
  }
  return { kind: "message", message: TRY_AGAIN };
}
