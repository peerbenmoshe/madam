// The day screen (docs/design-brief.md §6.3): its words, what is wrong with
// the form, the request it becomes, what each of the server's answers
// means for her, and the line that follows her typing. Plain functions with
// no browser and no network in them, so `npm test` covers every line, like
// onboardingText.ts.
//
// The server's own messages are never shown: they are written for a
// developer, and the page reads only the code (docs/tech-stack.md §3).

import { countsAs, countsAsFahrenheit } from "./adjust.ts";
import { OFFLINE, SESSION_REFUSED, TRY_AGAIN } from "./authText.ts";
import {
  EARLIEST_DATE,
  dateRangeProblem,
  formatDate,
  formatDateLong,
} from "./date.ts";
import {
  type Unit,
  formatTemperature,
  isPossibleTemperature,
  parseTemperature,
} from "./temperature.ts";
import { isTimeOfDay, minutesOfDay } from "./time.ts";

// ---- what travels to and from the server ----

export type Bleeding = "none" | "spotting" | "bleeding";
export type SecretionCategory = "clear_stretchy" | "milky" | "sticky";
export type Sensation = "dry" | "creamy" | "wet";
export type CervixFirmness = "firm" | "soft";
export type CervixPosition = "high_open" | "low_closed";
export type Intercourse = "none" | "protected" | "unprotected";
export type Disturbance =
  | "alcohol"
  | "poor_sleep"
  | "illness"
  | "medication"
  | "travel"
  | "vacation"
  | "new_thermometer"
  | "uti"
  | "yeast_infection";
export type Symptom = "breast_tenderness" | "bloating" | "pms";

// A temperature on the wire: whole hundredths, and the unit they are in.
export type Temperature = {
  hundredths: number;
  unit: Unit;
};

// An entry, as the API sends and reads it (backend/internal/api/day.go).
// null is "not said".
export type Entry = {
  temperature: Temperature | null;
  // "HH:MM". Present with a temperature, null without.
  measured_at: string | null;
  bleeding: Bleeding;
  secretion_category: SecretionCategory | null;
  sensation: Sensation | null;
  secretion_amount: number | null;
  secretion_description: string | null;
  cervix_firmness: CervixFirmness | null;
  cervix_position: CervixPosition | null;
  disturbances: Disturbance[];
  symptoms: Symptom[];
  intercourse: Intercourse | null;
  notes: string | null;
};

// Where a date falls among her cycles (docs/fam-rules.md §5): in a cycle
// with a known start, in the unknown-start cycle, or in none.
export type CycleDay =
  | { kind: "in_cycle"; number: number; day: number }
  | { kind: "unknown" }
  | { kind: "outside" };

// What the server says about a day's cycle (backend/internal/api/
// day_cycle.go). Every answer here is worked out by the server; the page
// only words them.
export type DayCycle = {
  day: CycleDay;
  // The date is a cycle start.
  is_start: boolean;
  // The number a cycle starting on this date has, or would have.
  start_number: number;
  // Whether saving this date with bleeding would suggest a new cycle.
  suggest_if_bleeding: boolean;
};

// GET /api/days/{date}, and PUT's answer.
export type Day = {
  date: string;
  // Her usual measurement time on that date, "HH:MM".
  fixed_time: string;
  // The account's unit: every temperature in the answer is in it, and the
  // box takes one in it (docs/tech-stack.md §3, Slice 9).
  unit: Unit;
  // null on a day with no entry.
  entry: Entry | null;
  cycle: DayCycle;
};

// The questions the server may want answered before it saves. The name is
// the error's code, and what goes into `confirmed` on "yes".
export type QuestionName =
  "no_temperature" | "unusual_temperature" | "bleeding_stopped";

// The body of PUT /api/days/{date}: the entry, the cycle start, or both.
// cycle_start is always sent, as the switch shows it: true makes the date a
// start, false makes it not one.
export type DayBody = {
  entry?: Entry;
  cycle_start: boolean;
  confirmed: QuestionName[];
};

// ---- the words ----

export const TITLE_TODAY = "Today's entry";
// Under the title on a day that has no entry.
export const NO_ENTRY_YET = "No entry yet.";
export const BACK = "Back";

export const DATE_LABEL = "Date";
export const TEMPERATURE_LABEL = "Temperature";
export const TEMPERATURE_EXAMPLE = "36.45";
// The same reading in °F: 36.45 °C is 97.61 °F.
export const TEMPERATURE_EXAMPLE_F = "97.61";
export const CELSIUS = "°C";
export const FAHRENHEIT = "°F";

// The unit as it is written beside a number.
export function unitSymbolOf(unit: Unit): string {
  return unit === "celsius" ? CELSIUS : FAHRENHEIT;
}

// The box's example, in her unit.
export function temperatureExample(unit: Unit): string {
  return unit === "celsius" ? TEMPERATURE_EXAMPLE : TEMPERATURE_EXAMPLE_F;
}
export const MEASURED_AT_LABEL = "Measured at";
export const CYCLE_START_LABEL = "Cycle starts on this day";
export const BLEEDING_LABEL = "Bleeding";
export const SECRETION_LABEL = "Cervical secretion";
export const DISTURBANCES_LABEL = "Disturbances";
export const DISTURBANCES_HINT =
  "A disturbed reading shows as a ring, and the line skips it.";
export const NOTES_LABEL = "Notes";
export const NOTES_EXAMPLE = "Mood, travel, anything else";
// The server's limit (docs/fam-rules.md §9.5). The box stops there.
export const NOTES_MAX = 2000;

// "Show all fields" (docs/design-brief.md §6.3, part 8): what it says
// closed, and open.
export const SHOW_ALL = "Show all fields";
export const HIDE_EXTRA = "Hide extra fields";
export const SENSATION_LABEL = "Sensation";
export const AMOUNT_LABEL = "Secretion amount";
// The mock says "Description" under the amount. A label is read alone by a
// screen reader, and by the message about its length, so it names its
// question in full.
export const DESCRIPTION_LABEL = "Secretion description";
export const DESCRIPTION_EXAMPLE = "In your own words";
// The server's limit (docs/fam-rules.md §9.5). The box stops there.
export const DESCRIPTION_MAX = 200;
// One heading over two rows of answers, as in the mock. Each row's own name
// is heard, not shown.
export const CERVIX_LABEL = "Cervix";
export const FIRMNESS_LABEL = "Firmness";
export const POSITION_LABEL = "Position";
export const SYMPTOMS_LABEL = "Symptoms";
export const INTERCOURSE_LABEL = "Intercourse";

export const SAVE = "Save entry";
export const SAVED = "Entry saved";
// A start saved on its own, on a day without an entry: the toast names
// what was done (docs/design-brief.md §7).
export const CYCLE_START_SAVED = "Cycle start saved";
export const CYCLE_START_REMOVED = "Cycle start removed";
export const DELETE = "Delete entry";
export const DELETED = "Entry deleted";
export const GO_TO_TODAY = "Go to today's entry";

export const DATE_NEEDED = "Pick a date.";
export const TEMPERATURE_NOT_A_NUMBER =
  "Enter the temperature as a number, like 36.45.";
export const TEMPERATURE_NOT_A_NUMBER_F =
  "Enter the temperature as a number, like 97.61.";
export const TEMPERATURE_IMPOSSIBLE =
  "That isn't a body temperature. Enter a value between 20.00 and 50.00 °C.";
// The same limits, which are exactly 68.00 to 122.00 °F.
export const TEMPERATURE_IMPOSSIBLE_F =
  "That isn't a body temperature. Enter a value between 68.00 and 122.00 °F.";
export const TIME_NEEDED = "Pick a time.";
export const NOTES_TOO_LONG = "Keep the notes under 2,000 characters.";
export const DESCRIPTION_TOO_LONG =
  "Keep the description under 200 characters.";

// The answers, in the order they are shown. The values are the server's.
export const BLEEDING_OPTIONS = [
  { value: "none", label: "None" },
  { value: "spotting", label: "Spotting" },
  { value: "bleeding", label: "Bleeding" },
] as const satisfies readonly { value: Bleeding; label: string }[];

export const SECRETION_OPTIONS = [
  { value: "clear_stretchy", label: "Clear, stretchy" },
  { value: "milky", label: "Milky" },
  { value: "sticky", label: "Sticky" },
] as const satisfies readonly { value: SecretionCategory; label: string }[];

// In docs/fam-rules.md §7's order, which is the order they are stored in.
export const DISTURBANCE_OPTIONS = [
  { value: "alcohol", label: "Alcohol" },
  { value: "poor_sleep", label: "Poor sleep" },
  { value: "illness", label: "Illness" },
  { value: "medication", label: "Medication" },
  { value: "travel", label: "Travel" },
  { value: "vacation", label: "Vacation" },
  { value: "new_thermometer", label: "New thermometer" },
  { value: "uti", label: "UTI" },
  { value: "yeast_infection", label: "Yeast infection" },
] as const satisfies readonly { value: Disturbance; label: string }[];

export const SENSATION_OPTIONS = [
  { value: "dry", label: "Dry" },
  { value: "creamy", label: "Creamy" },
  { value: "wet", label: "Wet" },
] as const satisfies readonly { value: Sensation; label: string }[];

// The amount is a number on the wire, 1 to 3. Option buttons choose text,
// so the screen uses these and amountFrom/amountText convert.
export const AMOUNT_OPTIONS = [
  { value: "1", label: "1" },
  { value: "2", label: "2" },
  { value: "3", label: "3" },
] as const satisfies readonly { value: string; label: string }[];
export type AmountText = (typeof AMOUNT_OPTIONS)[number]["value"];

export const FIRMNESS_OPTIONS = [
  { value: "firm", label: "Firm" },
  { value: "soft", label: "Soft" },
] as const satisfies readonly { value: CervixFirmness; label: string }[];

export const POSITION_OPTIONS = [
  { value: "high_open", label: "High, open" },
  { value: "low_closed", label: "Low, closed" },
] as const satisfies readonly { value: CervixPosition; label: string }[];

// In docs/fam-rules.md §7's order, which is the order they are stored in.
export const SYMPTOM_OPTIONS = [
  { value: "breast_tenderness", label: "Breast tenderness" },
  { value: "bloating", label: "Bloating" },
  { value: "pms", label: "PMS" },
] as const satisfies readonly { value: Symptom; label: string }[];

export const INTERCOURSE_OPTIONS = [
  { value: "none", label: "None" },
  { value: "protected", label: "Protected" },
  { value: "unprotected", label: "Unprotected" },
] as const satisfies readonly { value: Intercourse; label: string }[];

// amountText is the amount as its option's value, or null for none. A
// number the screen has no button for (the server allows only 1 to 3) is
// also null, so no button shows chosen; it is sent back as it came unless
// she chooses one.
export function amountText(amount: number | null): AmountText | null {
  return AMOUNT_OPTIONS.find((o) => o.value === String(amount))?.value ?? null;
}

// amountFrom is the number an amount option stands for.
export function amountFrom(text: AmountText | null): number | null {
  return text === null ? null : Number(text);
}

// dayTitle is the screen's title: "Today's entry", or the weekday and date
// of any other day. today is the device's date.
export function dayTitle(date: string, today: string): string {
  return date === today ? TITLE_TODAY : formatDateLong(date);
}

// cycleLine is the line under the title: "Cycle 4, day 8", or "Cycle ?
// (start unknown), day ?" in the unknown-start cycle (docs/fam-rules.md
// §5.2's spellings), or null for no line, outside any cycle (§5.3).
export function cycleLine(cycle: DayCycle): string | null {
  return cycleDayLine(cycle.day);
}

// cycleDayLine is the same line from where the date falls alone, as the
// graph's range answer gives it for every day.
export function cycleDayLine(day: CycleDay): string | null {
  switch (day.kind) {
    case "in_cycle":
      return `Cycle ${day.number}, day ${day.day}`;
    case "unknown":
      return "Cycle ? (start unknown), day ?";
    case "outside":
      return null;
  }
}

// cycleStartMessage is the line above the cycle-start switch, or null for
// none (and no frame). It is docs/design-brief.md §6.3's table, looked up
// from the switch (on), the chosen Bleeding button and the day as the
// server answered it:
//
//   on,  not a start                  "Cycle 5 will start on 08/11/2026
//                                      when you save."
//   off, a start                      "01/11/2026 will no longer start a
//                                      cycle when you save."
//   off, not a start, Bleeding, and   "You logged bleeding. If your period
//     the server would suggest one     started on this day, turn this on."
//
// It compares and computes nothing: whether a cycle is suggested, and its
// number, are the server's (docs/tech-stack.md §1.3).
export function cycleStartMessage(
  on: boolean,
  bleeding: Bleeding,
  day: Pick<Day, "date" | "cycle">,
): string | null {
  const { cycle } = day;
  if (on && !cycle.is_start) {
    return `Cycle ${cycle.start_number} will start on ${formatDate(day.date)} when you save.`;
  }
  if (!on && cycle.is_start) {
    return `${formatDate(day.date)} will no longer start a cycle when you save.`;
  }
  if (!on && bleeding === "bleeding" && cycle.suggest_if_bleeding) {
    return "You logged bleeding. If your period started on this day, turn this on.";
  }
  return null;
}

// Shown when a day that was opened as today is still on screen the next
// day: the screen never changes day by itself, so it says which day it
// holds.
export function otherDayNotice(date: string, today: string): string {
  return `This is the entry for ${formatDateLong(date)}. Today is ${formatDateLong(today)}.`;
}

// ---- the form ----

// What is on the screen. The temperature is text, exactly as typed; the
// rest are the entry's own values.
//
// The fields from sensation down are under "Show all fields". Closed, they
// are still sent: saving replaces the whole entry.
export type DayForm = {
  // The unit the temperature is typed in: the day's, never changed on
  // this screen.
  unit: Unit;
  temperature: string;
  // "HH:MM", or "" when she cleared it.
  measuredAt: string;
  bleeding: Bleeding;
  secretionCategory: SecretionCategory | null;
  disturbances: Disturbance[];
  notes: string;

  sensation: Sensation | null;
  secretionAmount: number | null;
  secretionDescription: string;
  cervixFirmness: CervixFirmness | null;
  cervixPosition: CervixPosition | null;
  symptoms: Symptom[];
  intercourse: Intercourse | null;

  // The cycle-start switch. It starts at what the server stores, and is not
  // part of the entry.
  cycleStart: boolean;
};

// dayFormFrom fills the form from what the server holds for the day. A day
// with no entry is a blank form: bleeding None, and "Measured at" at her
// usual time for that date. An entry without a temperature gets the usual
// time too, ready for when she adds one.
//
// The temperature is typed in the day's unit, the account's. The server
// sends the reading in that unit too; one in another would be shown with
// the wrong unit beside it, so that throws: it is a bug, not her data.
export function dayFormFrom(day: Day): DayForm {
  const entry = day.entry;
  if (entry?.temperature && entry.temperature.unit !== day.unit) {
    throw new Error("dayFormFrom: the reading isn't in the day's unit");
  }
  return {
    unit: day.unit,
    temperature: entry?.temperature
      ? formatTemperature(entry.temperature.hundredths)
      : "",
    measuredAt: entry?.measured_at ?? day.fixed_time,
    bleeding: entry?.bleeding ?? "none",
    secretionCategory: entry?.secretion_category ?? null,
    disturbances: entry?.disturbances ?? [],
    notes: entry?.notes ?? "",
    sensation: entry?.sensation ?? null,
    secretionAmount: entry?.secretion_amount ?? null,
    secretionDescription: entry?.secretion_description ?? "",
    cervixFirmness: entry?.cervix_firmness ?? null,
    cervixPosition: entry?.cervix_position ?? null,
    symptoms: entry?.symptoms ?? [],
    intercourse: entry?.intercourse ?? null,
    cycleStart: day.cycle.is_start,
  };
}

// hasExtraValues says whether anything under "Show all fields" holds a
// value. The section starts open when it does, so nothing she saved is
// hidden (docs/design-brief.md §6.3).
export function hasExtraValues(form: DayForm): boolean {
  return (
    form.sensation !== null ||
    form.secretionAmount !== null ||
    form.secretionDescription !== "" ||
    form.cervixFirmness !== null ||
    form.cervixPosition !== null ||
    form.symptoms.length > 0 ||
    form.intercourse !== null
  );
}

// What is wrong, by the control it is shown under. Empty: nothing.
export type DayProblems = {
  temperature?: string;
  measuredAt?: string;
};

// dayProblems checks the form before anything is sent: only what the page
// can know by itself. No temperature at all is not a problem here: the
// server asks about it. The time counts only with a temperature.
export function dayProblems(form: DayForm): DayProblems {
  const problems: DayProblems = {};
  const typed = parseTemperature(form.temperature);
  const celsius = form.unit === "celsius";
  if (typed.kind === "invalid") {
    problems.temperature = celsius
      ? TEMPERATURE_NOT_A_NUMBER
      : TEMPERATURE_NOT_A_NUMBER_F;
  } else if (typed.kind === "value") {
    if (!isPossibleTemperature(typed.hundredths, form.unit)) {
      problems.temperature = celsius
        ? TEMPERATURE_IMPOSSIBLE
        : TEMPERATURE_IMPOSSIBLE_F;
    }
    if (!isTimeOfDay(form.measuredAt)) {
      problems.measuredAt = TIME_NEEDED;
    }
  }
  return problems;
}

// dateProblem says what is wrong with the date in the date box, or null.
// The box is how she moves to another day, so a date it can't open is said
// under it: empty, before the floor, or after today (the device's date).
export function dateProblem(date: string, today: string): string | null {
  if (date === "") {
    return DATE_NEEDED;
  }
  return dateRangeProblem(date, EARLIEST_DATE, today);
}

// dayBody turns a form without problems into the request. confirmed is the
// questions she has answered "yes" to so far, and day what the server said
// about the day when it was opened.
//
// The switch is always sent. The entry is sent too, except on a day without
// one where she flipped the switch and the entry would hold nothing: then
// the start is saved alone, and nothing is asked (docs/tech-stack.md §8).
// An untouched blank day still sends its entry, and is asked about it.
export function dayBody(
  form: DayForm,
  confirmed: QuestionName[],
  day: Day,
): DayBody {
  const entry = entryFrom(form);
  const startAlone =
    day.entry === null &&
    form.cycleStart !== day.cycle.is_start &&
    sameEntry(entry, entryFrom(dayFormFrom({ ...day, entry: null })));
  return startAlone
    ? { cycle_start: form.cycleStart, confirmed }
    : { entry, cycle_start: form.cycleStart, confirmed };
}

// savedMessage is the toast after a save: what was done, by
// docs/design-brief.md §7's rule. An entry saved with a start is still
// "Entry saved".
export function savedMessage(body: DayBody): string {
  if (body.entry !== undefined) return SAVED;
  return body.cycle_start ? CYCLE_START_SAVED : CYCLE_START_REMOVED;
}

// Two entries built by entryFrom hold the same answers. Their keys are
// always in the same order, so their JSON is the same exactly then.
function sameEntry(a: Entry, b: Entry): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

// entryFrom is the entry as the form holds it.
//
// The time is sent only with a temperature: the server refuses one without
// the other. An empty text is sent as null. A form whose temperature isn't
// a number is a bug in the caller, so it throws rather than send a guess.
function entryFrom(form: DayForm): Entry {
  const typed = parseTemperature(form.temperature);
  if (typed.kind === "invalid") {
    throw new Error("dayBody: the temperature isn't a number");
  }
  const hasReading = typed.kind === "value";
  return {
    temperature: hasReading
      ? { hundredths: typed.hundredths, unit: form.unit }
      : null,
    measured_at: hasReading ? form.measuredAt : null,
    bleeding: form.bleeding,
    secretion_category: form.secretionCategory,
    sensation: form.sensation,
    secretion_amount: form.secretionAmount,
    secretion_description:
      form.secretionDescription === "" ? null : form.secretionDescription,
    cervix_firmness: form.cervixFirmness,
    cervix_position: form.cervixPosition,
    disturbances: form.disturbances,
    symptoms: form.symptoms,
    intercourse: form.intercourse,
    notes: form.notes === "" ? null : form.notes,
  };
}

// ---- the questions ----

// A question in Save's place (docs/design-brief.md §5 and §7): the words,
// and the two specific answers. "yes" goes ahead; "no" goes back to the
// control the question is about, `field`.
export type Ask = {
  name: QuestionName;
  question: string;
  yes: string;
  no: string;
  field: "temperature" | "bleeding";
};

// questionFor gives the words of a question the server asked about this
// form. The server decides whether to ask; the page only words it.
export function questionFor(name: QuestionName, form: DayForm): Ask {
  switch (name) {
    case "no_temperature":
      return {
        name,
        question: "Save without a temperature?",
        yes: "Save without",
        no: "Add a temperature",
        field: "temperature",
      };
    case "unusual_temperature": {
      const typed = parseTemperature(form.temperature);
      // The server asked about a temperature, so there is one. Without it
      // the question still has to read as a sentence.
      const shown =
        typed.kind === "value"
          ? `${formatTemperature(typed.hundredths)} ${unitSymbolOf(form.unit)}`
          : "This temperature";
      return {
        name,
        question: `${shown} is unusual. Is it correct?`,
        yes: "Yes, save it",
        no: "No, fix it",
        field: "temperature",
      };
    }
    // Asked when the entry is none or spotting and her most recent earlier
    // entry was bleeding (docs/fam-rules.md §6.3).
    case "bleeding_stopped":
      return {
        name,
        question: "Did bleeding stop?",
        yes: "Yes, it stopped",
        no: "No",
        field: "bleeding",
      };
  }
}

// deleteQuestion is the question in Save's place before an entry is
// deleted. Unlike the others it is the page's own, never the server's.
// "yes" deletes. date is "YYYY-MM-DD", and cycle what the server said about
// that day, if known.
//
// Deleting an entry leaves the day's cycle start (docs/tech-stack.md §3),
// so on a start the question says so: she mustn't think the cycle went too.
export function deleteQuestion(
  date: string,
  cycle?: DayCycle,
): Omit<Ask, "name" | "field"> {
  const stays = cycle?.is_start
    ? ` Cycle ${cycle.start_number} still starts on this day.`
    : "";
  return {
    question: `Delete the entry for ${formatDate(date)}? This can't be undone.${stays}`,
    yes: DELETE,
    no: "Keep it",
  };
}

// ---- what a failed request means ----

// ask: the server wants a question answered first. notOnboarded: she
// belongs on the onboarding screen, and the page goes there without a
// word. Otherwise a message, under one control when it is about one.
export type DayFailure =
  | { kind: "ask"; name: QuestionName }
  | { kind: "notOnboarded" }
  | {
      kind: "message";
      message: string;
      field?:
        | "date"
        | "temperature"
        | "measuredAt"
        | "notes"
        | "secretionDescription";
    };

// dayFailure reads a failed request about a day: GET, PUT, or the DELETE
// of its entry.
export function dayFailure(failure: {
  status: number;
  code?: string;
  field?: string;
}): DayFailure {
  if (failure.status === 0) {
    return { kind: "message", message: OFFLINE };
  }
  if (failure.status === 401) {
    return { kind: "message", message: SESSION_REFUSED };
  }
  switch (failure.code) {
    case "no_temperature":
    case "unusual_temperature":
    case "bleeding_stopped":
      return { kind: "ask", name: failure.code };
    case "not_onboarded":
      return { kind: "notOnboarded" };
    case "temperature_out_of_range":
      return {
        kind: "message",
        field: "temperature",
        message: TEMPERATURE_IMPOSSIBLE,
      };
  }
  if (failure.field === "date") {
    switch (failure.code) {
      // Her device's date is ahead of every clock on Earth, or the page
      // was open since yesterday. Either way the device is where to look.
      case "date_in_future":
        return {
          kind: "message",
          field: "date",
          message: "That date is in the future. Check the date on your device.",
        };
      case "date_too_early":
        return {
          kind: "message",
          field: "date",
          message: `Pick ${formatDate(EARLIEST_DATE)} or a later date.`,
        };
    }
  }
  if (
    failure.field === "measured_at" &&
    (failure.code === "invalid_time" || failure.code === "missing_field")
  ) {
    return { kind: "message", field: "measuredAt", message: TIME_NEEDED };
  }
  if (failure.field === "notes" && failure.code === "too_long") {
    return { kind: "message", field: "notes", message: NOTES_TOO_LONG };
  }
  if (
    failure.field === "secretion_description" &&
    failure.code === "too_long"
  ) {
    return {
      kind: "message",
      field: "secretionDescription",
      message: DESCRIPTION_TOO_LONG,
    };
  }
  // Everything else is a bug of ours or an outage, and there is nothing
  // she can correct.
  return { kind: "message", message: TRY_AGAIN };
}

// ---- the line that follows her typing ----

// What the line under the temperature says. When the reading will count as
// a different value, that value is `value`, shown in bold between `before`
// and `after`.
export type LiveLine = { before: string; value?: string; after?: string };

// liveLine says what the reading will count as (docs/design-brief.md
// §6.3), from the temperature and time as typed and her usual time for
// the day, "HH:MM". It is the mock's five sentences:
//
//   no temperature, at the usual time   "Your usual time is 07:00."
//   no temperature, another time        "Measured 45 min late. The value
//                                        will be adjusted to 07:00."
//   a temperature, at the usual time    "Measured at your usual time, so
//                                        no adjustment."
//   …another time, same after rounding  "Measured 1 min late. Too little
//                                        to change the value."
//   …and a different value              "Measured 45 min late, so it
//                                        counts as 36.30 °C. That's an
//                                        estimate."
//
// A temperature that isn't a number yet, or isn't a possible one, counts
// as no temperature. A cleared time counts as the usual time. The value is
// lib/adjust.ts's, the copy of the server's arithmetic; what is saved and
// drawn is always the server's own.
export function liveLine(
  form: Pick<DayForm, "unit" | "temperature" | "measuredAt">,
  fixedTime: string,
): LiveLine {
  const fixed = minutesOfDay(fixedTime);
  const measured = isTimeOfDay(form.measuredAt)
    ? minutesOfDay(form.measuredAt)
    : fixed;
  const off = measured - fixed;
  const when = `${Math.abs(off)} min ${off > 0 ? "late" : "early"}`;

  const typed = parseTemperature(form.temperature);
  if (
    typed.kind !== "value" ||
    !isPossibleTemperature(typed.hundredths, form.unit)
  ) {
    return off === 0
      ? { before: `Your usual time is ${fixedTime}.` }
      : {
          before: `Measured ${when}. The value will be adjusted to ${fixedTime}.`,
        };
  }
  if (off === 0) {
    return { before: "Measured at your usual time, so no adjustment." };
  }
  // In °C a value counts as adjusted when it differs; in °F, Celsius
  // still decides (fam-rules §3.4), so the shown value can't be the test.
  const counted =
    form.unit === "celsius"
      ? countsAsCelsius(typed.hundredths, measured, fixed)
      : countsAsFahrenheit(typed.hundredths, measured, fixed);
  if (!counted.adjusted) {
    return { before: `Measured ${when}. Too little to change the value.` };
  }
  return {
    before: `Measured ${when}, so it counts as `,
    value: `${formatTemperature(counted.value)} ${unitSymbolOf(form.unit)}`,
    after: ". That's an estimate.",
  };
}

// countsAs in countsAsFahrenheit's shape: in °C, a reading counts as
// adjusted exactly when its shown value changes.
function countsAsCelsius(
  raw: number,
  measured: number,
  fixed: number,
): { value: number; adjusted: boolean } {
  const value = countsAs(raw, measured, fixed);
  return { value, adjusted: value !== raw };
}
