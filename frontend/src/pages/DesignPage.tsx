import { useCallback, useState } from "react";
import type { ReactNode } from "react";
import { AppBar, NavLink } from "../components/AppBar.tsx";
import { Button, DangerButton, LinkButton } from "../components/Button.tsx";
import { Chart } from "../components/Chart.tsx";
import { Chips, OptionButtons } from "../components/Choices.tsx";
import { CycleBars } from "../components/CycleBars.tsx";
import { DateBox } from "../components/DateBox.tsx";
import { Disclosure } from "../components/Disclosure.tsx";
import { GraphLegend } from "../components/GraphLegend.tsx";
import { Question } from "../components/Question.tsx";
import { SegmentedControl } from "../components/SegmentedControl.tsx";
import { Switch } from "../components/Switch.tsx";
import { TemperatureBox } from "../components/TemperatureBox.tsx";
import { TextArea } from "../components/TextArea.tsx";
import { TextField } from "../components/TextField.tsx";
import { TimeBox } from "../components/TimeBox.tsx";
import { Toast } from "../components/Toast.tsx";
import { newPasswordProblem } from "../lib/authText.ts";
import {
  addDays,
  daysBetween,
  formatDate,
  formatDateLong,
} from "../lib/date.ts";
import type { Bar } from "../lib/cycleList.ts";
import { cycleStartMessage } from "../lib/dayText.ts";
import type { Day } from "../lib/dayText.ts";
import { MAX_DAYS, MIN_CYCLE_COLUMNS } from "../lib/graph.ts";
import type { Range as DaysRange, RangeDay } from "../lib/graph.ts";

// /design: every shared component of docs/design-brief.md §5 in one place,
// with made-up values, so the design can be checked on a real phone before
// any screen uses it. It reads and stores nothing. Not linked from the app;
// to be removed in the v1 review pass (docs/build-order.md, Slice 10).

// The class names are written out in full: Tailwind only generates the
// classes it finds as whole words in the source.
const COLOURS = [
  { name: "surface", fill: "bg-surface", use: "App background" },
  { name: "sheet", fill: "bg-sheet", use: "Chart-paper band" },
  { name: "ink", fill: "bg-ink", use: "Text, outlines" },
  { name: "muted", fill: "bg-muted", use: "Secondary text" },
  { name: "berry", fill: "bg-berry", use: "Lines, links" },
  { name: "accent", fill: "bg-accent", use: "Fills only" },
  { name: "blush", fill: "bg-blush", use: "Tracks, questions" },
  { name: "grid", fill: "bg-grid", use: "Fine chart lines" },
  { name: "grid-strong", fill: "bg-grid-strong", use: "Every 0.10 °C" },
  { name: "rule", fill: "bg-rule", use: "Hairlines" },
  { name: "danger", fill: "bg-danger", use: "Destructive, errors" },
];

const VIEWS = [
  { value: "dates", label: "Dates" },
  { value: "cycle", label: "Cycle" },
] as const;

const RANGES = [
  { value: "7", label: "7" },
  { value: "14", label: "14" },
  { value: "30", label: "30" },
  { value: "60", label: "60" },
  { value: "90", label: "90" },
  { value: "custom", label: "Custom" },
] as const;

const UNITS = [
  { value: "celsius", label: "°C" },
  { value: "fahrenheit", label: "°F" },
] as const;

const BLEEDING = [
  { value: "none", label: "None" },
  { value: "spotting", label: "Spotting" },
  { value: "light", label: "Light" },
  { value: "medium", label: "Medium" },
  { value: "heavy", label: "Heavy" },
] as const;

const DISTURBANCES = [
  { value: "alcohol", label: "Alcohol" },
  { value: "illness", label: "Illness" },
  { value: "poor-sleep", label: "Poor sleep" },
  { value: "travel", label: "Travel" },
  { value: "stress", label: "Stress" },
] as const;

const SECRETIONS = [
  { value: "clear_stretchy", label: "Clear, stretchy" },
  { value: "milky", label: "Milky" },
  { value: "sticky", label: "Sticky" },
] as const;

const FIRMNESS = [
  { value: "firm", label: "Firm" },
  { value: "soft", label: "Soft" },
] as const;

const POSITIONS = [
  { value: "high_open", label: "High, open" },
  { value: "low_closed", label: "Low, closed" },
] as const;

type View = (typeof VIEWS)[number]["value"];
// What the server would say about two days of cycle 4, which started on
// 01/11/2026, for the framed switch. Its words come from dayText, as on the
// day screen. 08/11 isn't a start, and a 5th cycle starting there would be
// suggested; 01/11 is the start itself.
const NOT_A_START: Pick<Day, "date" | "cycle"> = {
  date: "2026-11-08",
  cycle: {
    day: { kind: "in_cycle", number: 4, day: 8 },
    is_start: false,
    start_number: 5,
    suggest_if_bleeding: true,
  },
};
const A_START: Pick<Day, "date" | "cycle"> = {
  date: "2026-11-01",
  cycle: {
    day: { kind: "in_cycle", number: 4, day: 1 },
    is_start: true,
    start_number: 4,
    suggest_if_bleeding: false,
  },
};

type Range = (typeof RANGES)[number]["value"];
type Unit = (typeof UNITS)[number]["value"];
type Bleeding = (typeof BLEEDING)[number]["value"];
type Disturbance = (typeof DISTURBANCES)[number]["value"];
type Secretion = (typeof SECRETIONS)[number]["value"];
type Firmness = (typeof FIRMNESS)[number]["value"];
type Position = (typeof POSITIONS)[number]["value"];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-rule grid gap-4 border-t py-6">
      <h2 className="text-xl font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignPage() {
  const [view, setView] = useState<View>("dates");
  const [range, setRange] = useState<Range>("14");
  const [unit, setUnit] = useState<Unit>("celsius");
  const [bleeding, setBleeding] = useState<Bleeding | null>(null);
  const [disturbances, setDisturbances] = useState<Disturbance[]>(["alcohol"]);
  const [cycleStart, setCycleStart] = useState(false);
  const [stillAStart, setStillAStart] = useState(true);
  const [showRaw, setShowRaw] = useState(true);
  // Real state behind the two disabled switches, so that only `disabled`
  // stands between a tap and a flip.
  const [lockedOff, setLockedOff] = useState(false);
  const [lockedOn, setLockedOn] = useState(true);
  const [date, setDate] = useState("2026-11-08");
  const [emptyDate, setEmptyDate] = useState("");
  const [time, setTime] = useState("07:00");
  const [emptyTime, setEmptyTime] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("short");
  const [asking, setAsking] = useState(false);
  const [askingDelete, setAskingDelete] = useState(false);
  const [answer, setAnswer] = useState("Nothing saved yet.");
  const [secretion, setSecretion] = useState<Secretion | null>("milky");
  const [temperature, setTemperature] = useState("36.45");
  const [badTemperature, setBadTemperature] = useState("12");
  const [notes, setNotes] = useState("");
  const [firmness, setFirmness] = useState<Firmness | null>(null);
  const [position, setPosition] = useState<Position | null>("high_open");
  const [more, setMore] = useState(false);
  const [deleteTaps, setDeleteTaps] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [graphDays, setGraphDays] = useState<GraphDays>("14");
  const [graphRaw, setGraphRaw] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const [cycleDays, setCycleDays] = useState<CycleDays>("3");
  const [openedInCycle, setOpenedInCycle] = useState<string | null>(null);
  // The same function at every draw, so the toast's timer isn't restarted
  // by a redraw.
  const hideToast = useCallback(() => setToast(null), []);

  return (
    <main className="mx-auto max-w-md px-4 pb-16">
      <AppBar>
        <NavLink>Cycles</NavLink>
        <NavLink>Settings</NavLink>
      </AppBar>

      <div className="pt-2.5 pb-5">
        <h1 className="text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.015em]">
          Design components
        </h1>
        <p className="text-muted mt-1">
          Every shared piece, with made-up values. Nothing here is saved.
        </p>
      </div>

      <Section title="Colour">
        <ul className="grid grid-cols-2 gap-3">
          {COLOURS.map((colour) => (
            <li key={colour.name} className="flex items-center gap-2.5">
              <span
                className={`${colour.fill} border-rule size-10 flex-none rounded-xl border`}
              />
              <span className="grid text-sm leading-tight">
                <b>{colour.name}</b>
                <span className="text-muted text-xs">{colour.use}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="bg-accent text-ink rounded-xl px-3 py-2 font-bold">
          Ink on accent: the only way text sits on HotPink.
        </p>
      </Section>

      <Section title="Type">
        <p className="text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.015em]">
          {formatDateLong("2026-11-08")}
        </p>
        <p className="text-[2.5rem] leading-none font-extrabold tracking-[-0.03em] tabular-nums">
          36.55 <span className="text-muted text-xl font-medium">°C</span>
        </p>
        <p className="text-xl font-extrabold">Section heading</p>
        <p>
          Body text at 16px, weight 400. <b>Field labels are 700.</b> Digits
          line up: <span className="tabular-nums">36.11 / 37.00</span>.
        </p>
        <p className="text-muted text-sm">
          Secondary text at 14px. ‹ 07/11/2026 › … 45 min late − 0.05 °C
        </p>
        <p className="text-muted text-xs font-medium">
          Axis labels and small notes at 12px, weight 500.
        </p>
      </Section>

      <Section title="Buttons">
        <Button>Add today's entry</Button>
        <Button disabled>Save entry (disabled)</Button>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary">Close</Button>
          <Button variant="secondary" disabled>
            Log out (disabled)
          </Button>
          <LinkButton>Forgot password?</LinkButton>
        </div>
        <DangerButton onClick={() => setDeleteTaps((n) => n + 1)}>
          Delete entry
        </DangerButton>
        <p className="text-muted text-sm">
          The danger button is for what can't be undone, and never acts by
          itself: a question asks first. Tapped {deleteTaps}{" "}
          {deleteTaps === 1 ? "time" : "times"}.
        </p>
      </Section>

      <Section title="Segmented control">
        <SegmentedControl
          label="Graph view"
          options={VIEWS}
          value={view}
          onChange={setView}
        />
        <SegmentedControl
          label="Range in days"
          options={RANGES}
          value={range}
          onChange={setRange}
        />
        <SegmentedControl
          label="Temperature unit"
          options={UNITS}
          value={unit}
          onChange={setUnit}
        />
        <p className="text-muted text-sm">
          Chosen: {view}, {range}, {unit}.
        </p>
      </Section>

      <Section title="Option buttons">
        <OptionButtons
          legend="Bleeding"
          options={BLEEDING}
          value={bleeding}
          onChange={setBleeding}
        />
        <p className="text-muted text-sm">
          Chosen: {bleeding ?? "nothing yet"}.
        </p>
        <OptionButtons
          clearable
          legend="Cervical secretion"
          options={SECRETIONS}
          value={secretion}
          onChange={setSecretion}
        />
        <p className="text-muted text-sm">
          Secretion: {secretion ?? "none"}. This question may have no answer:
          tap the chosen one again to clear it. Bleeding, above, can't be
          cleared.
        </p>
        <fieldset className="min-w-0">
          <legend className="mb-2.5 font-bold">Cervix</legend>
          <div className="grid gap-2.5">
            <OptionButtons
              clearable
              legendHidden
              legend="Firmness"
              options={FIRMNESS}
              value={firmness}
              onChange={setFirmness}
            />
            <OptionButtons
              clearable
              legendHidden
              legend="Position"
              options={POSITIONS}
              value={position}
              onChange={setPosition}
            />
          </div>
        </fieldset>
        <p className="text-muted text-sm">
          Cervix: {firmness ?? "no firmness"}, {position ?? "no position"}. One
          heading over two rows; each row's own name is heard, not shown.
        </p>
      </Section>

      <Section title="Disclosure">
        <Disclosure
          closedLabel="Show all fields"
          openLabel="Hide extra fields"
          open={more}
          onToggle={setMore}
        >
          <p>Fields that are used less often go here.</p>
          <TextField label="Something extra" placeholder="Hidden, not gone" />
        </Disclosure>
        <p className="text-muted text-sm">
          {more ? "Open" : "Closed"}. What is typed inside stays while it is
          closed.
        </p>
      </Section>

      <Section title="Chips">
        <Chips
          legend="Disturbances"
          options={DISTURBANCES}
          values={disturbances}
          onChange={setDisturbances}
        />
        <p className="text-muted text-sm">
          Chosen: {disturbances.length > 0 ? disturbances.join(", ") : "none"}.
        </p>
      </Section>

      <Section title="Switch">
        <Switch
          label="Cycle starts on this day"
          checked={cycleStart}
          onChange={setCycleStart}
          message={cycleStartMessage(cycleStart, "bleeding", NOT_A_START)}
        />
        <p className="text-muted text-sm">
          08/11/2026, with Bleeding logged after a day without: the frame
          suggests a new cycle, and turning the switch on says what saving will
          do.
        </p>
        <Switch
          label="Cycle starts on this day"
          checked={stillAStart}
          onChange={setStillAStart}
          message={cycleStartMessage(stillAStart, "bleeding", A_START)}
        />
        <p className="text-muted text-sm">
          01/11/2026, a cycle start: nothing to say until it is turned off.
        </p>
        <Switch
          label="Show raw readings"
          checked={showRaw}
          onChange={setShowRaw}
        />
        <Switch
          label="Off, and disabled"
          checked={lockedOff}
          onChange={setLockedOff}
          disabled
        />
        <Switch
          label="On, and disabled"
          checked={lockedOn}
          onChange={setLockedOn}
          disabled
        />
      </Section>

      <Section title="Temperature box">
        <div className="bg-sheet grid gap-3.5 rounded-[20px] p-4 shadow-[inset_0_0_0_1px_var(--color-rule)]">
          <TemperatureBox
            label="Temperature"
            unit="°C"
            placeholder="36.45"
            value={temperature}
            onChange={setTemperature}
            describedBy="design-counts-as"
          />
          <p id="design-counts-as" className="text-sm">
            Measured 45 min late, so it counts as{" "}
            <b className="text-berry">36.30 °C</b>. That's an estimate.
          </p>
        </div>
        <TemperatureBox
          label="With an error"
          unit="°C"
          placeholder="36.45"
          value={badTemperature}
          onChange={setBadTemperature}
          error="That isn't a body temperature. Enter a value between 20.00 and 50.00 °C."
        />
        <p className="text-muted text-sm">
          The first holds "{temperature}", exactly as typed. A phone shows its
          number keyboard, with a dot or a comma.
        </p>
      </Section>

      <Section title="Text area">
        <TextArea
          label="Notes"
          placeholder="Mood, travel, anything else"
          maxLength={2000}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
        <p className="text-muted text-sm">
          {notes.length} characters, {notes.split("\n").length} line
          {notes.split("\n").length === 1 ? "" : "s"}.
        </p>
        <TextArea
          label="With an error"
          defaultValue="Too long, say."
          error="Keep the notes under 2,000 characters."
        />
      </Section>

      <Section title="Toast">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setToast("Entry saved")}>
            Show "Entry saved"
          </Button>
          <Button variant="secondary" onClick={() => setToast("Entry deleted")}>
            Show "Entry deleted"
          </Button>
        </div>
        <p className="text-muted text-sm">
          It rises near the bottom of the screen and leaves after 2.2 seconds.
          Now: {toast ?? "no toast"}.
        </p>
        {toast && <Toast message={toast} onDone={hideToast} />}
      </Section>

      <Section title="Date box">
        <DateBox
          label="Date"
          value={date}
          onChange={setDate}
          min="2026-01-01"
          max="2026-11-12"
        />
        <DateBox label="From" value={emptyDate} onChange={setEmptyDate} />
        <p className="text-muted text-sm">
          The first holds {date === "" ? "no date" : formatDate(date)}, and
          allows 01/01/2026 to 12/11/2026 only. A phone's picker offers later
          dates anyway: picking one is refused, with the reason.
        </p>
      </Section>

      <Section title="Time box">
        <TimeBox label="Measurement time" value={time} onChange={setTime} />
        <TimeBox
          label="Measured at"
          value={emptyTime}
          onChange={setEmptyTime}
          error={emptyTime === "" ? "Pick a time." : undefined}
        />
        <p className="text-muted text-sm">
          The first holds {time === "" ? "no time" : time}. The box always reads
          24-hour. The picker that opens is the phone's own, and may offer AM
          and PM.
        </p>
      </Section>

      <Section title="Text field">
        <TextField
          label="Email"
          type="email"
          autoComplete="off"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextField
          label="Invite code"
          autoComplete="off"
          hint="The code you were given with your invitation."
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="off"
          hint="Type 8 characters with an English letter and a digit, and the error goes away."
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={newPasswordProblem(password) ?? undefined}
        />
      </Section>

      <Section title="A question in place of Save">
        <p className="text-muted text-sm">{answer}</p>
        {asking ? (
          <Question
            question="Save without a temperature?"
            note="The day will show as a gap in the line."
            no="Add a temperature"
            yes="Save without"
            onNo={() => {
              setAsking(false);
              setAnswer("Answered: add a temperature.");
            }}
            onYes={() => {
              setAsking(false);
              setAnswer("Answered: save without.");
            }}
          />
        ) : (
          <Button onClick={() => setAsking(true)}>Save entry</Button>
        )}
      </Section>

      <Section title="A delete question: keeping is the pink answer">
        {askingDelete ? (
          <Question
            question="Delete the entry for 08/11/2026? This can't be undone."
            no="Keep it"
            yes="Delete entry"
            destructive
            onNo={() => setAskingDelete(false)}
            onYes={() => setAskingDelete(false)}
          />
        ) : (
          <DangerButton onClick={() => setAskingDelete(true)}>
            Delete entry
          </DangerButton>
        )}
      </Section>

      <Section title="Graph">
        <SegmentedControl
          label="Days shown"
          options={GRAPH_DAYS}
          value={graphDays}
          onChange={setGraphDays}
        />
        {/* Full width on a phone: the chart paper runs to the edges. */}
        <div className="bg-sheet -mx-4 py-2">
          <Chart
            range={graphWindow(Number(graphDays))}
            today={GRAPH_TODAY}
            showRaw={graphRaw}
            selected={opened}
            onOpen={setOpened}
          />
        </div>
        <p className="text-muted text-sm">
          {opened === null
            ? "Tap a day, or Tab to the chart and use the arrow keys."
            : `Opened ${formatDateLong(opened)}.`}
        </p>
        <GraphLegend
          fixedTime="07:00"
          showRaw={graphRaw}
          onShowRaw={setGraphRaw}
        />
      </Section>

      <Section title="Cycle view">
        <SegmentedControl
          label="Days in the cycle"
          options={CYCLE_DAYS}
          value={cycleDays}
          onChange={setCycleDays}
        />
        <div className="bg-sheet -mx-4 py-2">
          <Chart
            range={cycleWindow(Number(cycleDays))}
            today={GRAPH_TODAY}
            showRaw={false}
            selected={openedInCycle}
            onOpen={setOpenedInCycle}
            minColumns={MIN_CYCLE_COLUMNS}
          />
        </div>
      </Section>

      <Section title="Cycle lengths">
        <p className="text-muted text-sm">
          The Cycles screen's bar chart, with made-up histories: a few cycles,
          many, and long ones.
        </p>
        {BAR_SAMPLES.map(({ name, bars }) => (
          <div key={name} className="grid gap-2" data-sample={name}>
            <h3 className="text-sm font-bold">{name}</h3>
            <CycleBars bars={bars} />
          </div>
        ))}
      </Section>
    </main>
  );
}

// ---- the graph's made-up days ----

const GRAPH_DAYS = [
  { value: "7", label: "7" },
  { value: "14", label: "14" },
  { value: "30", label: "30" },
  { value: "90", label: "90" },
] as const;
type GraphDays = (typeof GRAPH_DAYS)[number]["value"];

// 90 days ending on a fixed "today", shaped as GET /api/days answers, with
// every mark the chart draws somewhere in the last 14: adjusted readings
// (ghosts), rings, a ring then a missing day (L6), an entry without a
// temperature, a tag without one (L9), a fever off the scale. Further
// back: a start on a day with no entry (E13), "?" before the first start,
// a disturbed fever (E16) and a reading below the scale.
const GRAPH_TODAY = "2026-11-08";
const GRAPH_STARTS = ["2026-08-20", "2026-09-17", "2026-10-15"];
const GRAPH_MISSING = ["2026-09-17", "2026-10-03", "2026-10-04", "2026-11-02"];
const GRAPH_DISTURBED: Record<string, "alcohol" | "illness" | "travel"> = {
  "2026-09-05": "illness",
  "2026-10-21": "alcohol",
  "2026-11-01": "alcohol",
  "2026-11-05": "illness",
};
// 06/11's fever was taken late too: its raw reading is off the scale as
// well, and isn't drawn.
const GRAPH_LATE = ["2026-10-27", "2026-11-06", "2026-11-07", "2026-09-30"];
const GRAPH_EARLY = ["2026-11-04"];
// Beyond the axis's limit, 35.80–37.50: markers at its edges.
const GRAPH_OFF_SCALE: Record<string, number> = {
  "2026-08-28": 3560,
  "2026-09-05": 3890,
  "2026-11-06": 3840,
};

function graphDay(date: string, starts = GRAPH_STARTS): RangeDay {
  const known = starts.filter((s) => s <= date);
  const start = known.at(-1);
  const cycleDay = start === undefined ? 0 : daysBetween(start, date) + 1;
  const cycle =
    start === undefined
      ? ({ kind: "unknown" } as const)
      : ({ kind: "in_cycle", number: known.length, day: cycleDay } as const);
  const base = {
    date,
    fixed_time: "07:00",
    cycle,
    is_start: starts.includes(date),
  };
  if (GRAPH_MISSING.includes(date)) {
    return { ...base, entry: null };
  }
  const tag = GRAPH_DISTURBED[date];
  const noise = (daysBetween("2026-01-01", date) * 37) % 11;
  const value =
    GRAPH_OFF_SCALE[date] ?? (cycleDay >= 16 ? 3668 : 3634) + noise * 2;
  const late = GRAPH_LATE.includes(date);
  const early = GRAPH_EARLY.includes(date);
  const reading = {
    raw: late ? value + 7 : early ? value - 5 : value,
    value,
    measured_at: late ? "07:45" : early ? "06:30" : "07:00",
    adjusted: late || early,
    timing: late ? ("late" as const) : early ? ("early" as const) : null,
    minutes_off: late ? 45 : early ? 30 : null,
  };
  const noTemperature = date === "2026-10-28" || date === "2026-10-30";
  return {
    ...base,
    entry: {
      reading: noTemperature ? null : reading,
      disturbed: tag !== undefined && !noTemperature,
      disturbances:
        date === "2026-10-30" ? ["travel"] : tag === undefined ? [] : [tag],
      bleeding:
        cycleDay >= 1 && cycleDay <= 4
          ? "bleeding"
          : cycleDay === 5
            ? "spotting"
            : "none",
      secretion_category:
        cycleDay >= 9 && cycleDay <= 11
          ? "sticky"
          : cycleDay === 12 || cycleDay === 13
            ? "milky"
            : cycleDay === 14 || cycleDay === 15
              ? "clear_stretchy"
              : cycleDay === 16
                ? "sticky"
                : null,
      notes: null,
    },
  };
}

const GRAPH_ALL = Array.from({ length: 90 }, (_, i) =>
  graphDay(addDays(GRAPH_TODAY, i - 89)),
);

function graphWindow(days: number): DaysRange {
  const list = GRAPH_ALL.slice(-days);
  return {
    from: list[0].date,
    to: GRAPH_TODAY,
    unit: "celsius",
    first_entry: "2026-08-11",
    days: list,
  };
}

// A current cycle of this many days, ending on the same "today": the
// first days, an ordinary length, a long one, and one over 90 days, which
// shows its last part: days 61 to 150.
const CYCLE_DAYS = [
  { value: "1", label: "1" },
  { value: "3", label: "3" },
  { value: "28", label: "28" },
  { value: "60", label: "60" },
  { value: "150", label: "150" },
] as const;
type CycleDays = (typeof CYCLE_DAYS)[number]["value"];

function cycleWindow(length: number): DaysRange {
  const start = addDays(GRAPH_TODAY, 1 - length);
  const shown = Math.min(length, MAX_DAYS);
  const from = addDays(GRAPH_TODAY, 1 - shown);
  return {
    from,
    to: GRAPH_TODAY,
    unit: "celsius",
    first_entry: "2026-08-11",
    days: Array.from({ length: shown }, (_, i) =>
      graphDay(addDays(from, i), [start]),
    ),
  };
}

// ---- the bar chart's made-up cycles ----

// Bars for these completed lengths, then an ongoing cycle of `now` days
// up to the graph's today, as cycleList.ts gives them.
function barsOf(lengths: number[], now: number): Bar[] {
  let start = addDays(GRAPH_TODAY, -(now - 1));
  const bars: Bar[] = [{ start, days: now, ongoing: true }];
  for (const days of [...lengths].reverse()) {
    start = addDays(start, -days);
    bars.unshift({ start, days, ongoing: false });
  }
  return bars;
}
const USUAL = [28, 29, 28, 27, 30, 28, 26, 29, 31, 28, 27, 33, 28];
const usual = (n: number) =>
  Array.from({ length: n }, (_, i) => USUAL[i % USUAL.length]);

// The extremes the rules allow (docs/build-log.md, Slice 7): many cycles,
// one far longer than the axis, and a current cycle that is.
const BAR_SAMPLES = [
  { name: "4 cycles", bars: barsOf([28, 26, 31], 8) },
  { name: "7 cycles", bars: barsOf(usual(6), 8) },
  { name: "14 cycles, a year", bars: barsOf(usual(13), 8) },
  { name: "27 cycles, two years", bars: barsOf(usual(26), 20) },
  { name: "66 cycles, five years", bars: barsOf(usual(65), 20) },
  { name: "One of 150 days", bars: barsOf([28, 29, 150, 27], 8) },
  { name: "One of 42 days", bars: barsOf([28, 42, 27], 30) },
  { name: "The current one on day 120", bars: barsOf([28, 29, 27], 120) },
  { name: "Only the current one", bars: barsOf([], 8) },
];
