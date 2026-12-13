# Madam — v1 Spec

_Status: approved by Pe'er. Amended at step 3 (data model): the rounding mode in
§6 and AC-1 is now decided, §5.2's intercourse field is defined, and §7 gains a
rule for dates before sign-up. See `data-model.md`._

_Amended at step 4 (rules and setup):_
- _§5.3 gains a hard rejection outside 20.00–50.00 °C, distinct from the 35–39 °C question._
- _§8.3 and AC-7 now look at the **most recent earlier entry**, not the previous calendar day. See `docs/fam-rules.md` §6.3 for the failure this closes._
- _The "shortest − 21 (20)" value is **dropped permanently**, not deferred._
- _§15 is trimmed: the method-fidelity research is resolved, the legal check remains._
- _`docs/fam-rules.md` is now the source of truth for the exact domain arithmetic and conditions. This spec says what the app does; that file says precisely how each rule computes, with test vectors._

_Amended in the design step (8 November 2026), approved by Pe'er on a clickable mock. `docs/design-brief.md` is the source of truth for how each screen looks and behaves to the touch:_
- _Dates display as **dd/mm/yyyy** (§3)._
- _The day entry's quick section gains the **"cycle starts on this day" switch**, directly above bleeding, and the new-cycle suggestion now appears on that switch (§5.1, §8.2, AC-5)._
- _The graph gains **bleeding and secretion rows** under the plot, and **‹ › paging** in the date view (§9.1, §9.2)._
- _The day popup **steps through the days** and shows bleeding, secretion, notes and cycle starts (§9.3)._
- _The stats show "based on N cycles" **once** (§10)._

_Amended in Slice 2 (13 November 2026), decided by Pe'er after using the sign-in screens on production:_
- _A **password** is at least 8 characters, typed on an English keyboard, with at least one letter and one digit (§2)._
- _**Sign-up says when an address already has an account.** Password reset gives one answer for every address (§2, and §15 for when to revisit)._
- _The user **stays logged in** on a device until she logs out there (§2)._

_Amended in the Slice 3 plan (14 November 2026):_
- _**"Today" is the date on her device** (§4, §5.1, §13). The server refuses only a date that hasn't begun anywhere on Earth, and any date before 1 January 2000._
- _**Onboarding is answered once** (§4)._

_Amended in the Slice 6 plan (3 December 2026):_
- _§9.3's narrow tap follows `design-brief.md` §6.1: a day **with an entry** opens itself; only a day without one snaps to the nearest reading._

_Amended in Slice 6 (12 December 2026):_
- _§9.3: the day popup **only shows a day**; editing stays on the day entry screen (Pe'er, 9 December 2026)._

_Amended in the Slice 7 plan (12 December 2026), approved by Pe'er:_
- _§9.1 says what Cycle view shows beyond an ordinary cycle: **a cycle over 90 days in parts**, and **the days before a known first start** as the earliest page. §9.3 says where the popup goes when it leaves the cycle shown._
- _§12 gains **AC-18 to AC-23**: Cycle view had no criteria._

_Amended in the Slice 8 plan (13 December 2026), approved by Pe'er:_
- _§10 takes `design-brief.md` §6.4's words: the title is **"Cycle 4, day 8"** (no "#"), and the note is the longer sentence. It says what the list and the bar chart do with **many cycles, a very long one, and the days before a known first start**, and gives the screen its address._
- _§12 gains **AC-24 to AC-26**: the screen had no criteria of its own beyond AC-8 and AC-12._

_Amended in the Slice 9 plan (13 December 2026), approved by Pe'er:_
- _§7: a change to the time **already in effect** is refused, and the **latest change can be undone**. Without undo, a mistyped time could never be corrected for the dates it covers: the guardrail forbids a last date before the current period's start. A change dated in the past says which readings it re-adjusts._
- _§11 says where Settings is and what each group does; §2 says what deleting an account does when its second step fails._
- _§12 gains **AC-27 to AC-29**: the measurement-time change, Fahrenheit, and account deletion._

## 1. Purpose

A mobile-friendly web app that replaces a paper FAM/BBT chart. v1 covers recording daily data, charting temperatures, and showing cycle-length statistics. It gives **no fertility verdicts** (interpretation level B).

The rules implemented are the ones from the paper chart the first user already fills in by hand. They are not a clinical standard, and `docs/fam-rules.md` §1 says so explicitly.

## 2. Users and accounts

- The app is built public-ready (any person can have an account, with strict per-user data isolation), but **sign-up requires an invite code at launch**.
- There is **one shared invite code**. It lives in server configuration so it can be changed if it leaks.
- Auth uses an established library or provider; no hand-rolled password handling.
- Sign-up includes email verification, password reset, and log out.
- A password has at least 8 characters, uses only what an English keyboard types (letters, digits, symbols), and includes at least one letter and one digit. The limit on characters is there because a keyboard left on Hebrew is the usual way to choose a password one can't type again.
- Sign-up tells the user when the address already has an account, and offers to log in. Asking for a password reset gives the same answer for every address.
- Logging in lasts: the user stays logged in on a device until she logs out there. Logging out on one device doesn't log out the others.
- **Account deletion permanently wipes all of the user's data.** Her data goes first, then her login (`tech-stack.md` §4). If the login can't be removed, she is told that her data is erased and can try again; the account she can still log in to is empty. A session she still has on another device can't bring the account back.

## 3. Screens

1. **Sign up / log in:** includes the invite code field at sign-up and a password reset flow.
2. **Onboarding:** current cycle start date (or "I don't know") and fixed measurement time.
3. **Home (graph):** the chart, view toggle, range controls, ghost-dot toggle, legend, and an "add entry" button.
4. **Day popup:** an overlay opened by tapping a dot on the graph.
5. **Day entry:** one screen used for both new and existing entries, with a quick section and "show all fields."
6. **Cycles and stats:** opened only on request. Shows the current cycle day, four stats, a bar chart, and the cycle list.
7. **Settings:** units, measurement time (with change history), and account.

**Dates display as dd/mm/yyyy** (for example 08/11/2026), as in Israel, with the weekday in words first where there is room. The graph's date row shows the day of the month only. Times are 24-hour. Layout and visual rules for every screen are in `docs/design-brief.md`.

## 4. Onboarding

After sign-up, the user enters two things.

- **Start date of her current cycle** (today or earlier), **or "I don't know."**
  - If she picks "I don't know," the current cycle is created as an **unknown-start cycle** (see section 8.4).
- **Fixed measurement time** (required). Nothing is filled in for her: this time decides every adjusted value from then on, so it has to be one she chose.

**"Today" is the date on her device.** The date box offers nothing later. The server can't know her time zone (section 13), so it refuses only a date that hasn't begun anywhere on Earth yet; between the two, a request that didn't come from our page could save tomorrow's date for part of the day. A date before 1 January 2000 is refused too: it is a mistyped year. The same two limits apply to every date the app accepts (section 5.1). The exact rule and its test vectors are in `docs/fam-rules.md` §9.1 and §12.9.

**Onboarding is answered once.** Until it is, a signed-in user sees only this screen. Once it is, the answers stand: sending them again changes nothing. The measurement time is changed later through Settings (section 7), which never alters past values, and a cycle start through the day entry's switch (section 8.2).

Units default to Celsius and can be changed later in Settings. There are no follow-up prompts in v1 (see Future ideas).

## 5. Daily entry

### 5.1 Quick section (always visible)

| Field | Notes |
|---|---|
| Date | Defaults to today. Editable. No future dates, where today is the date on her device (section 4). |
| Measurement time | Defaults to the fixed measurement time in effect for that date. Editable, minute precision. Only relevant when a temperature is entered. |
| Temperature | Optional. Entered to 2 decimals in the user's display unit. Saving an entry without a temperature asks "Save without a temperature?" While typing, the screen shows what the reading will count as after the time adjustment (section 6), labeled as an estimate. |
| Cycle starts on this day | A switch, placed directly above bleeding, because the new-cycle suggestion appears on it (section 8.2). |
| Bleeding / spotting | None, spotting, or bleeding. |
| Cervical secretion category | Clear/stretchy, milky, or sticky. |
| Disturbance tags | Alcohol, poor sleep, illness, medication, travel, vacation, new thermometer, UTI, yeast infection. |
| Notes | Free text (mood, travel, etc.). |

Late/early measurement is **not** a manual tag. It is derived only from the measurement time (see section 6).

### 5.2 "Show all fields" (expanded)

- **Sensation:** dry, creamy, or wet.
- **Cervical secretion details:** amount (1–3) and a free-text description.
- **Cervix:** firm or soft; high/open or low/closed.
- **Symptoms:** breast tenderness, bloating, PMS.
- **Intercourse:** none, protected, or unprotected. One field, so "no intercourse
  but contraception used" cannot be recorded. The method itself is not a field;
  the notes can hold it.

### 5.3 Rules

- **One entry per date.** Picking a date that already has an entry opens that entry for editing.
- Any past date can be backfilled or edited.
- Deleting an entry asks for confirmation.
- **Unusual temperature.** A temperature outside 35.00–39.00 °C (95.00–102.20 °F) is not rejected. Instead the app asks "This temperature is unusual, is it correct?"
  - **Yes** saves the entry.
  - **No** returns the user to the temperature field.
  - The bounds are an assumption and can be tuned.
- **Impossible temperature.** A temperature outside 20.00–50.00 °C is **rejected** with a clear message, not questioned. This is a wider net catching a different animal: 35–39 catches a human typo and asks, 20–50 catches a unit bug in our own code and refuses. The database carries a matching `CHECK` as a backstop, but the user should never meet it — the readable message comes from the API (`data-model.md` §4.2, `docs/fam-rules.md` §9).

## 6. Time adjustment

- Adjustment applies only to entries with a temperature. Every such entry taken at a time other than the fixed measurement time in effect for that date is adjusted.
- **Formula:** `adjusted = raw + 0.05 °C × (fixed_time − measured_time in minutes) / 30`
  - Early measurement adds; late measurement subtracts.
  - Example: fixed 07:00, measured 07:45, raw 36.62 → 36.62 − 0.075 = 36.545.
- The rate is **fixed in v1** (a user setting is a future idea). It is the rate the first user already uses on paper; it is not traced to a published source, and `docs/fam-rules.md` §1 states that openly.
- Calculations run in the canonical unit (Celsius); Fahrenheit is a display and input conversion only.
- Displayed values are precise to 0.01, rounded **half-up**, so 36.545 displays as **36.55**. The raw value is stored in thousandths of a degree and the adjusted value is rounded once, straight to the displayed precision (`data-model.md` §6.1).
- **Late/early is derived, never stored as a tag.** If the rounded adjusted value differs from the raw value:
  - the reading counts as adjusted and has a ghost dot (shown only when ghosts are toggled on);
  - the day popup shows a late/early indicator and marks the adjusted value as an estimate.
- If rounding makes adjusted equal raw (e.g. 1 minute late), no ghost and no indicator appear.
- The late/early indicator is **informational**: the adjusted dot stays solid and on the line.

## 7. Measurement time changes

- Settings holds a history of measurement times, each valid for a date range.
- When changing the time, the user also sets the **last date the previous time applied**. The new time applies from the following day.
- Guardrails:
  - The "last date" can't be in the future.
  - It can't be earlier than the start of the current period (no overlapping ranges). The current period is the latest one, even when it starts tomorrow.
  - The new time can't be the time already in effect: that change would change nothing, and would only add a line to the history.
- Changing the time never alters adjusted values for dates covered by earlier periods. A last date in the past does re-adjust the readings already logged after it, which is the point of choosing it; the screen says from which date before she saves.
- **The latest change can be undone** (added in the Slice 9 plan). Its dates go back to the time before it. Only the latest: undoing an earlier one would leave two periods meeting in the middle of nothing. The onboarding time can't be undone, so a time is always in effect. Undo is how a mistyped time is corrected: undo, then change again.
- **Dates before sign-up.** The time set during onboarding applies to every date before the first change, including days backfilled from before the account existed. There is never a date without a measurement time in effect.

## 8. Cycles

### 8.1 Basics

- A cycle starts on its day 1. The cycle day of any entry is **computed from the cycle start dates, not stored** on the entry.
- Cycles have no maximum length; day 41 and beyond are normal.
- **Numbering starts at 1.** The first cycle with a known start date is cycle #1.
- Moving or removing a cycle start recomputes all affected cycle days, lengths, and numbers automatically.

### 8.2 Starting a new cycle

- **Suggested start.** When the user logs bleeding (not spotting), the app asks whether a new cycle started on this date. The question appears **on the "cycle starts on this day" switch**, which is highlighted: she confirms by turning the switch on, and dismisses by leaving it off. There is no separate button, so nothing can look chosen when it isn't. The suggestion appears only when both of these are true:
  - the date isn't already a cycle start;
  - the most recent earlier entry, whatever its date, isn't a bleeding entry, so a single missing day in the middle of a period doesn't trigger a false suggestion.
- **Manual start.** The same switch is usable on any past date, for fixes and backfilling. It overrides the conditions above entirely.
- **The switch says what saving will change.** Turned on for a date that isn't a cycle start: "Cycle N will start on dd/mm/yyyy when you save." Turned off on a date that is one: "dd/mm/yyyy will no longer start a cycle when you save." Removing a start renumbers the cycles after it (8.1), so it is never silent.

### 8.3 "Did bleeding stop?" check

- When the user saves an entry with none or spotting, and **the most recent earlier entry, whatever its date,** is bleeding, the app asks "Did bleeding stop?"
  - **Yes** saves the entry.
  - **No** returns the user to the bleeding field.
- Purpose: stop a forgotten bleeding value from later triggering a false new-cycle suggestion.
- **This check uses the same lookback as 8.2 deliberately.** A narrower "previous calendar day" version leaves a hole: a missing day followed by a temperature-only entry saves bleeding as *none*, which 8.2 then reads as the end of the period and offers a new cycle mid-period. The net has to reach as far as the rule it protects. Worked example in `docs/fam-rules.md` §6.3.
- Accepted cost: returning after a long break may prompt this question about a bleeding entry from weeks ago. One extra tap, chosen over an arbitrary cut-off.

### 8.4 Unknown-start cycle and entries outside cycles

- If onboarding started with "I don't know," the **unknown-start cycle** covers everything from the first entry up to the day before the first known cycle start.
  - It has no number and shows as "Cycle ? (start unknown)."
  - Its cycle days are shown as "?".
  - It is excluded from all stats.
  - If the user later marks a start date inside it (manual toggle), it becomes a normal cycle and numbering updates.
- If onboarding had a known date, entries dated before the first known cycle start belong to no cycle. Their cycle day is shown **blank**, not "?" — blank means "outside any cycle," "?" means "inside a cycle whose start is unknown."

## 9. Home graph

### 9.1 Views

The user toggles between two views. **In both views, the X axis shows the date and the cycle day** (cycle day is "?" in an unknown-start cycle and blank outside any cycle).

- **Date view (default):**
  - opens on the last 14 days;
  - presets: 7, 14, 30, 60, 90 days;
  - custom from–to range capped at 90 days, and a start before the first entry is clamped to the first entry;
  - no future dates, and the date pickers themselves block invalid choices (end before start, more than 90 days, future dates);
  - **‹ › arrows page by the whole range** (a 14-day view moves 14 days). The next arrow stops at today, and the previous one stops at the first entry, so a page never starts before it. A custom range pages by its own length;
  - cycle starts are drawn as vertical lines.
- **Cycle view:**
  - shows one cycle, from its day 1 to the day before the next day 1, or to today;
  - opens on the current cycle, with previous/next navigation to other cycles;
  - **a cycle longer than 90 days is shown in parts of at most 90 days,** because a range of days is capped there. The parts count back from the cycle's last day, so the current cycle opens on its latest 90 days. Previous/next walk the parts before they leave the cycle;
  - **the earliest page is the days before the first cycle start,** from the first entry, when there are any. It is the unknown-start cycle ("?") if onboarding said "I don't know", and otherwise "Before cycle 1" with blank cycle days: no cycle, but nothing she logged is hidden;
  - the choice between the two views is not remembered: opening the app shows the date view.

### 9.2 Dots and lines

- **Solid dot:** the reading (the adjusted value if adjusted).
- **Small faded dot (ghost):** the raw value. It appears only when it differs from the adjusted value **and** the "show raw readings" toggle is on. The toggle is **hidden by default**.
- **Hollow ring:** a reading with any disturbance tag. The line skips it and connects its neighbors.
- **No reading that day:** a gap in the line.

Note that the last two are different holes: a disturbed day is stepped over, a missing day stops the line. A charting library controls that with a single setting per series, so the line is drawn as separate connected segments (`tech-stack.md` §8.3).

**Rows under the graph.** As on the paper chart, the days carry rows under the plot: date, cycle day, **bleeding** (bleeding or spotting) and **cervical secretion** (clear/stretchy, milky or sticky). The legend explains their marks.

### 9.3 Legend and interaction

- A small legend explains the dot types and the cycle-start line.
  - The ghost item appears only while ghosts are shown.
  - On desktop the legend is always visible in the top-right corner. On mobile it sits behind an "ⓘ" icon.
- Tapping a dot or its ghost opens the **day popup**. When days are wide enough to tap one by one, tapping any day opens that day, including an empty one. When they are too narrow (30 days and more on a phone), a tap on a day without an entry opens the nearest day with a reading. The popup shows:
  - raw value, adjusted value (labeled as an estimate), and measurement time (the raw value always shows here, whatever the ghost toggle says);
  - the late/early indicator and the disturbance tags;
  - bleeding, cervical secretion and the notes;
  - a note when a cycle starts on that day;
  - a **"Show day"** button that opens the day entry screen ("Add entry" on a day without one).
- **The popup only shows a day; it never edits one.** Entering and editing stay on the day entry screen, which "Show day" opens (`design-brief.md` §6.2 has the reasons).
- **‹ › arrows in the popup step one calendar day** at a time, including days without an entry, from the first entry up to today. Swiping sideways does the same. When a step leaves the visible range, the graph pages with it. In Cycle view it moves to the cycle holding that day, and the first day that view can show is where ‹ stops: a cycle start can be earlier than the first entry.
- The popup has **one height on every day**, so the arrows and buttons stay in place while stepping. Longer days scroll in the middle, under a fixed top (date, cycle-start note, temperature).

## 10. Cycles and stats screen

- The screen is opened on request only; it isn't on the home screen. "Cycles" in the home screen's app bar opens it, at `/cycles`, and "‹ Graph" returns to the graph as it was.
- **Current cycle:** "Cycle N, day X" with "Started Sunday 01/11/2026." under it, or "Cycle ? (start unknown)", or "No cycle yet" with no cycle at all. Today is the device's date, as everywhere (section 4).
- **Stats (all time, completed cycles with a known start only):**
  - average cycle length;
  - shortest cycle;
  - longest cycle;
  - latest cycle length.
- **Cycle length** runs from day 1 up to the day before the next day 1. The current cycle is excluded from stats.
- The stats share one note, shown once under them, since all four count the same cycles: "In days, based on 3 completed cycles. The current cycle counts once it ends." With no completed cycles there are no numbers, only "Not enough data yet. Stats appear once a cycle has ended."
- The average is shown to 1 decimal.
- **Bar chart:** X = cycle start date, Y = length in days. The ongoing cycle appears as a faded bar labeled "ongoing." The unknown-start cycle is not shown. **Every cycle with a known start has a bar**, however many: the labels thin as the bars narrow, and the list below holds every number. **A cycle longer than 49 days** is cut with a break mark and its length written above it, so one long cycle doesn't flatten the rest.
- **Cycle list:** newest first, with cycle number, start date, end date, and length. The ongoing cycle shows its days so far. The unknown-start cycle shows as "Start unknown, to dd/mm/yyyy" and "Length unknown". **Days before a known first start are not a row:** they are no cycle and have no length; Cycle view still shows them ("Before cycle 1", section 9.1). Tapping a row opens that cycle in Cycle view, and the phone's Back returns to this screen.

## 11. Settings

Opened from the graph's app bar ("Cycles  Settings"), at `/settings`; "‹ Graph" returns to the graph as she left it. Layout and words: `docs/design-brief.md` §6.5.

- **Units:** °C (default) or °F. Saved as soon as it is tapped. Every temperature the app shows follows it, and the day entry's temperature is typed in it. Stored values never change: Fahrenheit is display and input only (`docs/fam-rules.md` §3.5).
- **Measurement time:** the time in effect, its history, the change flow and undo (see section 7).
- **Account:** log out (this device only), and delete account, which asks first.

## 12. Key acceptance criteria

These are a starting set; more get written per feature during the build. The precise arithmetic behind them, with worked test vectors, is in `docs/fam-rules.md` §12.

- **AC-1 Adjustment (late).** Given fixed time 07:00, when the user saves 36.62 at 07:45, then the stored raw value is 36.62 and the adjusted value is 36.545, displayed as **36.55** (half-up).
- **AC-2 Adjustment (early).** Given fixed time 07:00, when the user saves 36.40 at 06:30, then the adjusted value is 36.45.
- **AC-3 No ghost when rounding cancels.** Given fixed time 07:00, when the user saves 36.50 at 07:01, then no ghost dot and no late/early indicator exist for that day.
- **AC-4 Duplicate date.** Given an entry exists for 3 March, when the user picks 3 March in a new entry, then the existing entry opens for editing.
- **AC-5 Cycle suggestion.** Given the most recent earlier entry is not bleeding, when the user logs bleeding, then the "cycle starts on this day" switch is highlighted with the question whether a new cycle started on that date, and turning it on starts one when she saves. It does not ask for spotting.
- **AC-6 No false suggestion over a gap.** Given 1 March is bleeding and 2 March has no entry, when the user logs bleeding on 3 March, then no new-cycle suggestion appears.
- **AC-7 "Did bleeding stop?"** Given 3 March is bleeding and 4 March has no entry, when the user saves 5 March with none, then the app asks "Did bleeding stop?", and "No" returns her to the bleeding field. The gap on 4 March does not suppress the question.
- **AC-8 Retroactive cycle start.** Given cycle 3 starts 1 May, when the user marks 20 April as a cycle start, then entries from 20 April onward show recomputed cycle days, and numbers and stats update.
- **AC-9 Measurement time change.** Given 07:00 applied until 31 March and 06:30 from 1 April, when viewing 15 March, then its adjusted value is computed against 07:00.
- **AC-10 Disturbed reading.** Given a reading tagged "alcohol," then it shows as a hollow ring and the line connects its neighbors instead.
- **AC-11 Range cap.** When the user picks a custom range, the date pickers don't allow more than 90 days, an end before the start, or any future date.
- **AC-12 Unknown onboarding.** Given the user picks "I don't know" at onboarding, then her entries show cycle day "?" and the stats screen shows "Not enough data yet" until a cycle with a known start completes.
- **AC-13 No temperature.** When the user saves an entry without a temperature, then the app asks for confirmation. Once saved, the day appears as a gap in the line.
- **AC-14 Unusual temperature.** When the user enters 34.20 °C, then the app asks whether it's correct, and saves only after "Yes."
- **AC-15 Ghost toggle.** Given an adjusted reading, then no ghost dot appears until the user turns on "show raw readings."
- **AC-16 Isolation.** Given two accounts, no API request from user A can read or change user B's data. This is tested twice: once through the API, and once directly against the database as the application role, to prove Row Level Security is active rather than merely enabled (`docs/fam-rules.md` §12.7).
- **AC-17 Impossible temperature.** When a temperature outside 20.00–50.00 °C reaches the API, then it is rejected with a readable message and never reaches the database constraint.
- **AC-18 Cycle view opens on the current cycle.** Given the latest cycle start is 1 November (cycle 4) and today is 8 November, when the user chooses Cycle, then the graph shows 1 to 8 November as cycle days 1 to 8, titled "Cycle 4" and "01/11/2026 to today", and the next arrow is off.
- **AC-19 Between cycles.** Given cycle 3 starts 4 October and cycle 4 starts 1 November, when the user goes back from cycle 4, then the graph shows 4 to 31 October, days 1 to 28, whole; the next arrow returns to cycle 4. The previous arrow is off on the earliest page.
- **AC-20 "?" and blank.** Given "I don't know" at onboarding, then the days before the first cycle start are the page "Cycle ? (start unknown)" and every cycle day on it is "?" (the graph half of AC-12). Given a known start, then entries before it are the page "Before cycle 1" and their cycle days are blank.
- **AC-21 Long cycle.** Given a cycle of more than 90 days, then every one of its days can be reached in Cycle view, and the page never asks for more than 90 days at once.
- **AC-22 Stepping out of the cycle.** Given Cycle view with the day popup open on day 1 of cycle 4, when the user steps to the day before, then the view shows cycle 3 and the popup its last day. Closing the popup leaves the view on cycle 3.
- **AC-23 Renumbering.** Given Cycle view, when the user marks a cycle start through "Show day" and comes back, then the cycles' titles, dates and cycle days are recomputed.
- **AC-24 Statistics.** Given completed cycles of 28, 30 and 27 days and a current one, then the Cycles screen shows Average 28.3, Shortest 27, Longest 30 and Latest 27, and once under them "In days, based on 3 completed cycles. The current cycle counts once it ends." Given no completed cycle, it shows no numbers and "Not enough data yet. Stats appear once a cycle has ended." (`docs/fam-rules.md` §12.6).
- **AC-25 Bar chart.** Then there is one bar per cycle with a known start, oldest on the left, and the current cycle last as a faded, dashed bar labelled "ongoing". A cycle longer than 49 days is cut with a break mark and its length is written above it. Whatever the number of cycles, no two labels overlap and nothing is wider than the phone.
- **AC-26 From the list to Cycle view.** When the user taps a row, then Cycle view shows that cycle; the phone's Back returns to the Cycles screen, and "‹ Graph" from there to the graph as she left it.

- **AC-27 Changing the measurement time.** Given 07:00 from onboarding and 06:30 from 1 April, when the user gives a last date of 31 March, or one after today, then the change is refused with the reason; a last date of 1 April is accepted, and 06:30 then applies on 1 April only. A change to 06:30 while 06:30 is in effect is refused. Undoing the latest change returns its dates to the time before it, and an earlier change can't be undone (`docs/fam-rules.md` §12.8).
- **AC-28 Fahrenheit.** Given °F in Settings, then the graph, the day popup and the day entry show °F, and a reading typed as 97.91 °F shows back as 97.91 °F (F1). Back in °C, the same readings show in °C, unchanged.
- **AC-29 Account deletion.** When the user confirms deleting her account, then no row of hers remains in any table, her login no longer exists, and she is signed out. If the login can't be removed, she is told her data is erased and can try again. A token she still holds can't create the account again.

## 13. Non-goals for v1

- Fertile/infertile verdicts and temperature-shift detection.
- The **"shortest − 21 (20)" value**, which is dropped permanently rather than deferred. It appears on the paper chart but was never used in practice.
- Thermometer type, cycle intent, and medical context (pills, PCOS).
- Configurable quick-entry fields and a configurable correction rate.
- Importing past paper data.
- Multiple entries per date.
- Onboarding follow-up prompts.
- Time zone handling. Entries use the date and time as entered; when traveling, the user can add a note. "Today" is whatever date her device shows (section 4), so no time zone is stored or asked for.
- Export resembling the paper chart (planned for v2).
- WhatsApp bot (v3). The backend is still an API from day one.
- Reminders or notifications, partner sharing, offline mode, and a native app.

## 14. Future ideas

- Thermometer type, cycle intent, and medical context, with gentle prompts to fill them in later.
- A user-configurable correction rate.
- User-configurable quick-entry fields.
- Option C: rule-based temperature-shift detection (e.g. Sensiplan-style rules). If it is ever built, its rules go in `docs/fam-rules.md` first.
- Time zone handling for travel.
- Paper-chart-style export, and the WhatsApp bot.

## 15. To research

Most of the original list is closed. Madam implements the first user's own paper method rather than a clinical standard, deliberately — the project's primary goals are the process and the learning, and an app that disagreed with her existing history would be worse, not better. `docs/fam-rules.md` §1 records that choice and labels the correction rate as unsourced rather than implying authority it doesn't have.

What remains:

- **Confirm the direction of the correction with the first user** — early adds, late subtracts. Currently an assumption; a sign error would be visibly wrong to someone who has charted by hand for months. Ten seconds to check, so check.
- **Whether sign-up should reveal that an address has an account,** before opening sign-up publicly. Today it does (§2), which lets anyone learn whether a given address uses the app, and for this kind of app that is itself private. While sign-up needs the invite code the exposure is small. `docs/tech-stack.md` §4 has the reasoning.
- **Legal and privacy check before opening sign-up publicly.** GDPR (health data is a special category) and Israel's Privacy Protection Law after Amendment 13. This is attached to public sign-up, not to v1: while the app is invite-gated with one user and an EU region, the exposure is minimal.
