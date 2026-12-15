# Madam — Design Brief

_Status: approved by Pe'er on 8 November 2026, after four rounds on a
clickable mock. Written in the design step that replaced "design post-v1"
(`tech-stack.md` §11)._

_Amended in Slice 3 (14 November 2026): §5 and §9 gain the time box, and
§10 the onboarding screen, which the mock doesn't have. Both are built;
the time box is checked on Android and not yet on an iPhone._

_Amended after Slice 4 (16 November 2026): §5 and §6.3 say what was built
for the day screen, and where it differs from the mock; §9 gains what the
phone showed with its keyboard open._

_Amended in the Slice 5 plan (28 November 2026): §6.3 gains the words of
the cycle line under the title, of a start saved alone, of deleting a
start's entry, and of "Did bleeding stop?"._

_Amended after Slice 5 (1 December 2026): §6.3 says what was built for the
cycle-start switch and the line under the title._

_Amended in the Slice 6 plan (3 December 2026): §6.1 and §6.2 say what
Slice 6 builds of the graph and the popup, and what waits; §9's note on the
rows under the plot says how they will be measured._

_Amended after Slice 6 (12 December 2026): §6.1 and §6.2 say what was
built, and the four places it differs from the mock: sticky secretion is
grey, the axis stops at 35.80–37.50 °C with a marker beyond, the popup
never edits and shows Timing only when adjusted, and its date is
1.125rem. §9's rows and swipe notes are settled, and §10's item on the
rows is closed._

_Amended in the Slice 7 plan (12 December 2026): §6.1 says what Cycle view
shows, its titles, its 14-column minimum and how the toggle behaves; §6.2
where the popup's ‹ stops there._

_Amended in the Slice 8 plan (13 December 2026): §6.4 says what the Cycles
screen does where the mock stops: a bar chart for any number of cycles and
for one far over 35 days, the titles without a cycle, its address and the
way back. The mock's chart works for its four cycles only: from the fifth,
its dates overlap (measured at 360 and 390px)._

_Amended in the Slice 9 plan (13 December 2026): §6.5 says what Settings
does where the mock stops: the measurement-time history, the change form,
undo, the delete question, and every word; §6.1's app bar becomes "Cycles
Settings"; §5's toast lets taps through._

This file is the **source of truth for how Madam looks and how its screens
behave to the touch**. `spec-v1.md` says what the app does, and
`fam-rules.md` says how each rule computes. Where this file and the mock
disagree, this file wins. Where this file and the spec disagree about
behaviour, the spec wins, and one of them is wrong: fix it in the same PR.

**The mock:** `docs/design/mock.html` opens in any browser, phone-sized, with
made-up data. It's a reference for layout, spacing and behaviour, not code to
copy: it draws its own SVG chart, and the app uses Recharts and React.

---

## 1. Who it's for, and when

- **The first user**, who has charted by hand on a printed paper table for
  months. She is a junior UX/UI designer.
- **At about 07:00, on a phone, half awake, often one-handed.** The most
  common job takes seconds: type a temperature, maybe tap Bleeding, save.
- **Later, calmly:** read the graph, step through days, look at cycle
  lengths.
- **Health data.** The tone is calm and plain. No celebration, no
  gamification, no verdicts (interpretation level B).

**The problem this step fixed:** the shell looked "like some admin-control
page" (Pe'er). Design tokens make colours and fonts cheap to change later,
but not layout and interaction. Those are decided here, before Slice 3
builds the first screen.

## 2. Direction: her paper chart, on a phone

The most characteristic thing in her world is the printed chart: a pink
grid, a hand-drawn line, and rows of observations under each day. Madam
keeps that.

- **One bold element: the graph band.** Pink chart paper, a deep berry line,
  and the paper chart's rows (date, cycle day, bleeding, secretion) lined up
  under the days. Everything around it stays quiet.
- **HotPink is the "chosen" colour.** Selected options, dots, the main
  button, the cycle-start marker. Always as a fill, with ink text or an ink
  outline.
- **Avoided on purpose**, as the look of generated design: identical rounded
  cards with soft shadows, a cream background with a serif display face, a
  tile of big numbers for statistics, all-caps labels, gradients as
  decoration.

## 3. Colour

Light only in v1 (Pe'er, 8 November 2026). The values live in the `@theme`
block of `frontend/src/index.css` (`tech-stack.md` §8.2), and nothing else
paints colour.

Contrast was computed with the WCAG formula on 8 November 2026. Text needs
4.5:1, and graphical objects (lines, outlines) need 3:1.

| Token | Value | Use | Contrast |
|---|---|---|---|
| `surface` | `#FFFFFF` | App background | n/a |
| `sheet` | `#FFF8FB` | The chart-paper band, the temperature card | n/a |
| `ink` | `#2B1726` | Text, outlines, the cycle-start line | 16.8:1 on `surface`, 6.3:1 on `accent` |
| `muted` | `#6E5866` | Secondary text, axis labels; at 35%, the "sticky" mark | 6.5:1 on `surface`, 5.6:1 on `blush`; `ink` on the sticky mark 9.5:1 |
| `berry` | `#A0185A` | The temperature line, dot outlines, links, the "late" flag | 7.6:1 on `surface`, 7.2:1 on `sheet` |
| `accent` | `#FF69B4` | HotPink: fills only, with `ink` on top | 2.65:1 on `surface`, so never text or a thin line |
| `blush` | `#FFEAF3` | Today's column, control tracks, highlighted questions | n/a |
| `grid` | `#F7DCE8` | Chart paper, fine lines (every 0.05 °C) | decorative |
| `grid-strong` | `#EBB6CE` | Chart paper, every 0.10 °C | decorative; `ink` on it 9.7:1 |
| `rule` | `#EAD7E0` | Hairlines between groups, unselected borders | decorative |
| `danger` | `#B3261E` | Destructive actions and error text only | 6.5:1 on `surface` |

**Rules:**
- **Neutrals lean toward plum,** not grey, so the page reads as one family
  with the accent.
- **A HotPink dot always has a berry outline,** which carries the 3:1.
- **Status isn't colour alone.** Every state also has a word, a shape or a
  position: a "45 min late" flag, a ring for disturbed, a letter in the
  secretion row.
- **Shadows only on things that float:** the legend, the day popup, the
  toast.

## 4. Type

**Atkinson Hyperlegible Next**, one family. The Braille Institute designed it
for legibility, which suits reading half awake. It is **self-hosted**: the
files are embedded in the binary like the rest of the frontend, so the CSP
stays `'self'` and nothing is fetched from Google. This reverses
`tech-stack.md` §8.2's "no web fonts" (decided by Pe'er, 8 November 2026).
Fallback: the system font stack.

| Role | Size | Weight |
|---|---|---|
| Screen title ("Sunday 08/11/2026") | 1.75rem | 800 |
| Temperature being typed | 2.5rem | 800 |
| Temperature in the popup | 2.75rem | 800 |
| Section heading | 1.25rem | 800 |
| Body, field labels | 1rem | 400 / 700 |
| Secondary text, buttons in controls | 0.875rem | 400–700 |
| Axis labels, small notes | 0.75rem (SVG: 11px; strip row labels 10.5px) | 500 |

- Digits that line up use `tabular-nums`.
- **Inputs are at least 16px,** or iOS zooms the page on focus.
- Sentence case everywhere. No all-caps labels.

## 5. Components

| Component | Look | Used for |
|---|---|---|
| Segmented control | Pill track in `blush`; the chosen segment is a `accent` pill with an ink outline | Dates/Cycle, range presets, °C/°F |
| Option buttons | 48px tall, radius 14, `rule` border; chosen = `accent` fill, ink border, bold | Single choices in the form (bleeding, secretion, sensation…) |
| Chips | 40px, fully rounded, same chosen state | Multiple choices (disturbances, symptoms) |
| Primary button | 54px, radius 16, `accent` with an ink outline, weight 800 | One per screen: "Add today's entry", "Save entry", "Show day" |
| Secondary button | 48px, radius 14, ink outline on `surface` | "Close", "Log out", the "no" side of a question |
| Danger answer | The secondary button with its text in `danger`. *Added in Slice 9* | The "yes" of a delete question: "Delete entry", "Delete everything" |
| Switch | 50×30, `accent` with ink outline when on | "Cycle starts on this day", "Show raw readings" |
| Date box | Looks like a field and shows the date as dd/mm/yyyy; the native date picker sits invisibly on top of it (§9) | Every date input |
| Time box | The date box's twin: it shows the time as 24-hour "07:05" ("hh:mm" in `muted` while empty), with the native time picker invisibly on top (§9). *Built in Slice 3 (`components/TimeBox.tsx`)* | Every time input: the fixed measurement time, and a reading's time in Slice 4 |
| Text field | 48px, radius 12, `rule` border, with its label above in bold. Focus is a `berry` border with a `blush` ring. An error shows under it in `danger`, bold. *Added in the design foundation (12 November 2026), from the mock's inputs: the table had no text input* | Email, password, invite code |
| Bottom sheet | Radius 26 at the top, a handle, over a dimmed backdrop | The day popup |
| Toast | Ink pill, 2.2 s. Taps go through it (Slice 9 plan) | "Entry saved", "Entry deleted" |

*As built in the design foundation* (`frontend/src/components/`):
- **Choices are native inputs.** The segmented control and the option
  buttons are radio buttons, the chips are checkboxes and the switch is a
  checkbox with `role="switch"`, each hidden inside the label that is drawn.
  The browser supplies the keyboard behaviour (one tab stop, arrow keys) and
  the screen-reader semantics. The mock's `aria-pressed` buttons would have
  needed script for both.
- **Small controls keep their look and get a 44px tap area** (§8). A segment
  is 36px tall and a chip 40px, as in the mock; an invisible pseudo-element
  extends what a finger can hit. The switch (30px) is extended the same way,
  and its label flips it too.
- **Buttons have two sizes:** 54px for a primary button alone, 48px for a
  secondary button and for a primary button beside one (the question).
- **`/design`** showed every component with made-up values, for checking on a
  phone. *Removed in Slice 10* (`tech-stack.md` §12): its checks run on the
  screens that use each component, and the chart's over a staged server
  (`deploy/browser-check/README.md`). The switch's disabled state, needed
  only until Slice 5 (below), went with it.

*Planned for Slice 4 (15 November 2026), each shown on `/design` before the
day screen uses it:*
- **Option buttons that can be cleared.** §6.3 says tapping the chosen
  secretion again clears it, and a radio button can't be un-chosen. So the
  option buttons gain a `clearable` variant, for the questions that may
  have no answer. Bleeding stays as it is: one is always chosen.
- **A switch that can be disabled,** for "Cycle starts on this day" until
  Slice 5 (§6.3).
- **A text area,** the text field's twin with the same label, border and
  focus, for the notes.
- **The temperature box:** the mock's large number (2.5rem, weight 800)
  over an ink underline, with the unit beside it.
- **The toast** of the table above, which nothing has needed until now.

*As built in Slice 4* (15–16 November 2026; PRs #57 and #60): all five, as
planned, and four more:
- **A disclosure** (`Disclosure.tsx`, a native `<details>`) for "Show all
  fields": the mock's berry label over a hairline, at least 48px tall, with
  a chevron that turns (not with reduced motion). Its owner decides whether
  it starts open.
- **A danger button** (`DangerButton` in `Button.tsx`), the mock's
  danger-link: bold text in `danger`, no fill and no underline, 44px tall.
  For "Delete entry" now and "Delete account" in Slice 9. It never acts by
  itself.
- **Option buttons with a hidden legend** (`legendHidden`), for two rows of
  answers under one heading (the cervix): each row is named for a screen
  reader, not on screen.
- **A question takes the focus.** When it replaces Save, the focus moves to
  the answer that changes nothing. Without that, the focus fell to the page
  when Save went, or stayed on a Delete link the taller bar now covered.

Measured while building: the space bar on an already-chosen radio button
fires no event in Chrome, so clearable option buttons clear on the key
itself. The temperature box is a text input with `inputmode="decimal"`, not
`type="number"`, which drops what it can't read and gives back `36,` as
empty.

Questions that need an answer (save without a temperature, unusual
temperature, "Did bleeding stop?", delete) **replace the Save button in
place** with the question and two buttons, never a browser dialog.

- **A delete question turns the emphasis around** (Pe'er, Slice 9).
  Elsewhere the answer that goes ahead is the pink primary button. When
  going ahead erases something ("Delete entry", "Delete account"),
  keeping is the pink button and deleting is the danger answer: white,
  with red text. The places stay, keeping on the left, and the focus is
  on keeping either way. A pink "Delete everything" read as the answer
  the screen recommends, and the focus ring alone didn't say otherwise.
  `Question`'s `destructive` flag; `day.mjs` and `settings.mjs` check
  which answer is pink and which red.

## 6. Screens

### 6.1 Home: the graph

```
● Madam                         Cycles  Settings
Sunday 08/11/2026
Cycle 4, day 8. Nothing logged yet today.
┌──────────── chart paper band (sheet) ─────────────┐
│ [Dates|Cycle]                               (ⓘ)   │
│ [7][14][30][60][90][Custom]                       │
│  ‹   26/10/2026 to 08/11/2026  ›                  │
│      14 days                                      │
│ °C ┌──────────────────────────────────────────┐   │
│36.9│ pink grid, berry line, HotPink dots      │   │
│36.5│ rings for disturbed, gaps for missing    │   │
│    ├──────────────────────────────────────────┤   │
│Date│ 26 27 28 … 8                             │   │
│ Day│ 23 24 … (1) 2 …                          │   │
│Bleeding  ■ ■ ■ ·                              │   │
│Secretion S S       S M                        │   │
│    └──────────────────────────────────────────┘   │
└───────────────────────────────────────────────────┘
[ Add today's entry ]   ← sticky at the bottom
```

**The chart:**
- **Paper:** horizontal lines every 0.05 °C, heavier every 0.10 °C, which is
  where the Y labels are ("36.5"). A vertical line between days. The range
  is at least 36.20–37.00 and grows to fit the visible readings, **to at
  most 35.80–37.50**. When it grows too far for a label on every 0.10 °C
  (16px each), the labels thin to every 0.2 °C, on round values;
  the lines don't (Slice 6, PR 7: a fever to 39.0 made them overlap on
  `/design`). *Changed 7 December 2026 (Pe'er):* the range used to grow
  without a limit, and a 38.90 fever squeezed the normal range, where
  the shift is read, into the bottom third. A reading beyond the limit
  is a marker at the edge (below).
- **Rows under the plot**, in the same day columns:
  - **Date:** day of the month.
  - **Day:** cycle day. Day 1 sits in a `accent` circle, and it's "?" inside
    an unknown-start cycle and blank outside any cycle.
  - **Bleeding:** a `berry` square for bleeding, a small dot for spotting.
  - **Secretion:** a cell in `accent` (clear, stretchy, "C"), `accent` at 42%
    (milky, "M") or `muted` at 35% (sticky, "S"): pink for the two
    fertile kinds, grey for the least. *Changed 7 December 2026 (Pe'er,
    after the first user's look at `/design`):* sticky was `grid-strong`,
    a pale pink too close to milky; painted over the paper the two were
    25.7 apart in RGB, and are now 55.7.
- **Marks:**
  - a reading is a `accent` dot with a 1.75px `berry` outline;
  - a disturbed reading is a ring, the line skips it, and its neighbours
    connect;
  - a raw reading (only with "Show raw readings" on) is a small faded
    `berry` dot, joined to its adjusted dot by a dotted line;
  - the line is `berry`, 2px, and a day without a temperature ends it;
  - **a reading off the scale** (above or below the range at its limit;
    a fever) is an arrowhead inside the plot, its tip on the edge,
    pointing out. It is filled like a dot, hollow when disturbed, grows
    with the selected day, and the line runs to its tip (or skips it, as
    a ring). From 17px a column its value ("38.40") is written just
    inside it, on a halo of `sheet`. The column's tap target and its
    label for screen readers are a day's like any other, so the popup
    shows the real reading. A raw reading off the scale isn't drawn.
    It stays out of the margin above the plot, which is the cycle-start
    marker's place. (Pe'er, 7 December 2026.)
- **A cycle start:** a dashed ink line at the left edge of day 1, through
  the plot and the rows, with a `accent` marker on top.
- **Today's column** is shaded `blush`. **The selected day** (popup open) is
  shaded HotPink at 20%, and its dot grows by 2px.
- **Density,** by column width: from 17px every label and every letter
  shows and dots are 5.5px. Narrower, labels thin to every k-th day counting
  back from the last, letters disappear, and dots are 4px (from 9px) or
  2.6px. Day 1's circle always shows; once labels thin, it counts as a
  label, so a cycle-day label closer than 19px to it is hidden (Pe'er,
  6 December 2026: at 90 days the circle covered its neighbours, measured
  in Slice 6's rows spike). *Added in Slice 7:* with a cycle day of 100 or
  more in view, the Day row's labels are at least 24px apart, at every
  second (or third…) date label, because three digits are 21px wide and ran
  together. A last label that would pass the phone's edge moves left to
  stay inside it.
- **Legend,** behind ⓘ: every mark above with a drawn sample, the
  off-the-scale arrowhead included, then the "Show raw readings" switch.
  The ghost sample shows only while ghosts do.

**Controls:**
- **Dates view:** presets 7, 14, 30, 60, 90 and **Custom**, then **‹ ›**
  around the visible range ("26/10/2026 to 08/11/2026", "14 days").
  - The arrows page by the **whole range**. › is disabled at today. ‹
    stops at the first entry: the window clamps so it never starts before
    it.
  - Choosing a preset keeps the current end date, clamped the same way.
  - **Custom** shows From and To date boxes and "Up to 90 days." The
    pickers' limits block an end before the start, more than 90 days, a
    future date and a start before the first entry. The arrows page a
    custom range by its own length.
- **Cycle view:** ‹ › around "Cycle 4" and its dates ("01/11/2026 to
  today"). The unknown-start cycle is "Cycle ? (start unknown)". Planned
  for Slice 7, below.

**Taps:** a column is the tap target, full height. **At 17px or wider it
opens exactly that day,** including empty days. Narrower, a column without
an entry opens the nearest day with a reading, within about one column per
14 days visible. Each column is focusable and opens on Enter or Space.

**In Slice 6** (planned 3 December 2026, built by 10 December;
`tech-stack.md` §3 and §8):
- **The Dates/Cycle toggle is hidden** until Slice 7 builds the cycle view
  (Pe'er). Until then ⓘ is alone on the controls' first row, at its right,
  and the presets have the row below. They don't fit side by side at 360px:
  the presets are 300px, and with ⓘ the row needs 382px (PR 8, measured).
- **The app bar keeps "Log out"** until Settings (Slice 9); "Cycles" and
  "Settings" arrive with their screens. *Slice 9:* "Cycles  Settings", and
  "Log out" moves into Settings (§6.5).
- **The days are columns,** as drawn above: each dot at its column's
  centre, the cycle-start line on its left edge. The spike drew points.
- **The rows under the plot** are aligned one of three ways, measured
  first and picked by Pe'er (§9). *Picked and built:* the rows are drawn
  in the chart's own SVG, as in the mock, each mark within 0.02px of its
  column's centre.
- **"Show raw readings" is remembered per device,** off until turned on.
- **The chart doesn't animate:** no line drawing itself in when the page
  opens (§8). The line starts at the window's first reading; it never
  comes in from the edge.
- **The chart is one stop for Tab,** and ← → move between its columns.
  Each column is still focusable and opens on Enter or Space.
- **"Add today's entry"** opens the day screen, and coming back shows the
  graph where it was, read again.

**In Slice 7: Cycle view** (planned and built 12 December 2026, approved by
Pe'er;
`tech-stack.md` §3 and §8):
- **The toggle** sits at the left of ⓘ's row, as in the mock. In Cycle view
  the presets' row goes, and ‹ › have the cycles. While the cycles are read, the
  space between the arrows is empty and "Loading…" stands in the chart's
  place, at its height, so nothing moves when they arrive.
- **Choosing Cycle always opens the current cycle** (`spec-v1.md` §9.1).
  Choosing Dates returns to the range she left, its preset included.
- **The view is in the address and nowhere else.** Opening the app shows
  Dates. Rejected: remembering it per device, as "Show raw readings" is,
  because `/` would then mean two things. Settings (Slice 9) may revisit it.
- **The titles,** name over dates:

  | Page | Name | Dates |
  |---|---|---|
  | A finished cycle | Cycle 3 | 04/10/2026 to 31/10/2026 |
  | The current cycle | Cycle 4 | 01/11/2026 to today |
  | Part of a long cycle | Cycle 4, days 61 to 150 | 31/08/2026 to 28/11/2026 |
  | The unknown-start cycle | Cycle ? (start unknown) | until 07/08/2026 |
  | Days before a known first start | Before cycle 1 | 01/07/2026 to 07/08/2026 |
  | No cycle start at all, and not "I don't know" | No cycle yet | 01/07/2026 to today |

  The unknown-start cycle says "until", as in the mock: "01/07/2026 to …"
  would read as a known start. When it is over 90 days long, each part says
  both its dates, which are the part's. "No cycle yet" is the title of every
  part of its stretch too, and a part of one day is "Cycle 4, day 1".
- **Never fewer than 14 columns.** A cycle on day 3 would otherwise be
  three columns of 109px at 390px, and on day 1 one column would be the
  whole chart, shaded as today. So it starts at the left and fills up, as
  on her paper chart. The spare columns are empty paper: no date, no label,
  no tap. From day 15 the columns narrow by one a day.
- **No other density rule.** An ordinary cycle is drawn like the 30-day
  range: full detail (letters, every label) fits up to 19 days at 390px and
  17 at 360px; a 28-day cycle has columns of 11.6px and 10.6px.
- **No days at all,** a new account that answered "I don't know": "No cycle
  yet", and the paper with today's column.

### 6.2 The day popup

- **One fixed height on every day:** `min(88%, max(56%, 440px))` of the
  screen, so the arrows and buttons never move while stepping.
- **Locked top:** the handle; ‹ › around the weekday and date, with the cycle
  text under it; "Cycle 4 starts on this day" with the cycle-start mark, on
  start days; the temperature and, when adjusted, "Estimate. Adjusted from
  36.37 °C to your usual time, 07:00." That temperature area keeps its
  height on empty days too.
- **Scrolling middle:** Measured, At, Timing (a "45 min late" flag only when
  rounding changed the value), Bleeding, Secretion, the disturbance tags
  with "Disturbed, so the line skips this reading.", then **Notes**, with
  line breaks kept. Scroll shadows appear only when there's more to scroll.
- **Locked bottom:** "Show day" (or **"Add entry"** on a day with no entry)
  and "Close".
- **Stepping:** ‹ › move one **calendar day**, empty days included ("Nothing
  logged on this day." or "No temperature on this day."). ‹ stops at the
  first entry and › at today. Swiping sideways does the same on a phone,
  and ← → on a keyboard.
- **Stepping past the edge of the graph pages the graph,** with the same
  paging as the arrows. In Cycle view it moves to the cycle holding that
  day, and Close stays on it. *Built in Slice 7:* there ‹ stops at the
  first day the view can show, which is her first cycle start when that is
  before her first entry.

**In Slice 6** (planned 3 December 2026, built 11 December;
`tech-stack.md` §8):
- **The open popup is in the address** (Pe'er). A phone's Back button
  closes it, and coming back from "Show day" reopens it on that day, read
  again.
- **While the graph pages,** the popup keeps its height and its locked
  parts, and the middle waits for the new window's answer.
- **The words:** "Nothing logged on this day.", "No temperature on this
  day.", "Estimate. Adjusted from 36.37 °C to your usual time, 07:00.",
  "45 min late" (or "early"), "Disturbed, so the line skips this
  reading.", and "Cycle 4 starts on this day". They are in
  `lib/graphText.ts`, with tests.
- **Swipe** is the mock's: a sideways movement of more than 60px, and more
  than 1.5 times the vertical one.
- **The popup only shows a day; it never edits one** (Pe'er, 9 December
  2026). "Show day" and "Add entry" open the day screen, where all
  entering and editing stays. Why: stepping to the next day would meet
  unsaved typing; the form is long, with a sticky Save, and would be
  cramped in a sheet with the keyboard open; the save questions would
  stack on top of the sheet; and the day screen already has its own
  address.

*As built (Slice 6, PR 9):*
- **Timing shows only on an adjusted reading,** as the "45 min late" flag.
  The mock also wrote "On time" and "20 min late, no change"; the server
  sends the minutes only when the value changed (`tech-stack.md` §3), and
  At already shows the time.
- **The date is 1.125rem, on one line,** not the mock's 1.25rem: at 360px
  "Wednesday 09/12/2026" wrapped between the arrows, and a two-line date
  on some days moved the arrows while stepping.
- **Closing after a step paged the graph leaves the graph on that
  window,** not the one the popup was opened on.
- **The details scroll under the swipe too** (`touch-action: pan-y` on
  them as well as the sheet), and a phone's scrollbar runs in the sheet's
  margin, not over the values.
- **Closing gives the focus back** to the day's column.

### 6.3 Day entry

Order, top to bottom. The things saved most often come first:

1. **Date** box (weekday and dd/mm/yyyy).
2. **Temperature card** (`sheet`):
   - the temperature, 2.5rem, °C beside it;
   - "Measured at" and the time on one row;
   - **a live line** saying what the reading will count as: "Measured 45 min
     late, so it counts as **36.30 °C**. That's an estimate." Or "Too little
     to change the value." when rounding cancels it, or "Measured at your
     usual time, so no adjustment."
3. **Cycle starts on this day** (switch). It sits right above Bleeding
   because the suggestion lives on it (below).
4. **Bleeding:** None, Spotting, Bleeding. One is always chosen; None by
   default.
5. **Cervical secretion:** Clear, stretchy · Milky · Sticky. Tapping the
   chosen one again clears it.
6. **Disturbances** (chips), with "A disturbed reading shows as a ring, and
   the line skips it."
7. **Notes.**
8. **Show all fields** (sensation, secretion amount and description, cervix,
   symptoms, intercourse).
9. **Delete entry** (existing entries only), then the sticky **Save entry**.

**The cycle-start switch and its message.** One control holds the answer.
An earlier mock had a separate pink "Start new cycle" button, and it looked
already chosen (Pe'er). When there's something to say, the switch's box is
framed in `berry` on `blush` with one line above the switch:

| Switch | Day already a cycle start? | Bleeding chosen, previous entry not bleeding? | Message |
|---|---|---|---|
| On | No | Either | "Cycle 5 will start on 08/11/2026 when you save." |
| Off | Yes | Either | "01/11/2026 will no longer start a cycle when you save." |
| Off | No | Yes | "You logged bleeding. If your period started on this day, turn this on." |
| any other case | | | No message, no frame |

The third row is the spec's new-cycle suggestion (`spec-v1.md` §8.2): turning
the switch on confirms it, and leaving it off dismisses it.

**In Slice 4** (planned 15 November 2026; `tech-stack.md` §8):
- **All nine parts are built, and the switch is shown disabled** (Pe'er).
  Its rules, its message and its write are Slice 5. Rejected: leaving it
  out until then; showing it read-only.
- **The title** is "Today's entry", or the weekday and date for any other
  day. The mock's line under it ("Cycle 4, day 8") needs the cycle rules,
  so it waits for Slice 5; a day without an entry says "No entry yet."
- **The date box opens the day that is picked,** as in the mock: that
  day's entry if it has one, a blank form if not. Values typed and not
  saved are dropped.
- **"Measured at" starts at her usual time** for that date, and an
  existing reading shows its own time.
- **The live line** has the mock's five wordings: "Your usual time is
  07:00."; "Measured 45 min late. The value will be adjusted to 07:00.";
  "Measured at your usual time, so no adjustment."; "Measured 1 min late.
  Too little to change the value."; and "Measured 45 min late, so it counts
  as **36.30 °C**. That's an estimate."
- **"Show all fields" starts open when the entry has a value in it,** so
  nothing she saved is hidden. Open, it reads "Hide extra fields".
- **The questions,** in Save's place (§5, §7): "Save without a
  temperature?" with "Add a temperature" and "Save without"; "34.20 °C is
  unusual. Is it correct?" with "No, fix it" and "Yes, save it"; "Delete
  the entry for 14/11/2026? This can't be undone." with "Keep it" and
  "Delete entry".
- **A day left open overnight** shows a notice with "Go to today's entry".
  The screen never changes day by itself.
- **A "Back" button** at the top, where the mock has "Graph", until the
  graph exists.

**As built in Slice 4** (16 November 2026; PRs #59 and #60). All nine parts,
in the order above. Where it differs from the mock:
- **"Measured at" is a full-width time box** in the card, not a label and a
  time on one row: the same component as onboarding's, and it reads cleanly
  at 390px.
- **The disabled switch has a line under it,** "Cycle starts can't be
  changed here yet." A switch showing "off" on a day that *is* a cycle start
  would otherwise read as a statement.
- **The description is labelled "Secretion description",** not
  "Description": a label is read alone by a screen reader and by the
  too-long message ("Keep the description under 200 characters.").
- **Every single answer under "Show all fields" can be cleared,** as
  secretion can: each may be "not said".
- **"Show all fields" also opens for a refusal about a field inside it,**
  so no message is hidden.

*Checked by Pe'er on an Android phone, on production* (16 November 2026):
the whole screen, the extra fields and Delete. The decimal keyboard offers
both a comma and a dot, and the page doesn't zoom when the temperature is
focused. Zooming on focus is iOS's habit, so an iPhone is still the real
test of that (`TextField.tsx` keeps inputs at 16px or more for it).

**In Slice 5** (planned 28 November 2026; `tech-stack.md` §3 and §8):
- **The switch is live,** with the table above. "Cycle starts can't be
  changed here yet." goes. The frame is the `Switch`'s own option, shown on
  `/design`.
- **The line under the title:** "Cycle 4, day 8" in a cycle with a known
  start; "Cycle ? (start unknown), day ?" in the unknown-start cycle, both
  of `fam-rules.md` §5.2's spellings (Pe'er); nothing outside any cycle
  (§5.3). "No entry yet." stays under it on a day without an entry.
- **A start saved on its own** (a day without an entry, nothing typed):
  the toast says "Cycle start saved" or "Cycle start removed", by §7's rule
  that a toast names what was done. An entry saved with it is still "Entry
  saved".
- **Deleting the entry of a day that starts a cycle:** "Delete the entry
  for 01/11/2026? This can't be undone. Cycle 4 still starts on this day."
  The start stays, and she is told so.
- **"Did bleeding stop?"** in Save's place, with "Yes, it stopped" and
  "No" (§7). "No" takes her to the chosen Bleeding button.

**As built in Slice 5** (1 December 2026; PRs #71 and #73). Everything in
the list above, with the mock's frame: `blush` background, a 1.5px `berry`
border, radius 16. The message sits above the switch, small, bold and
`berry`, and the frame rises in (no motion with "reduce motion").
What the list didn't say:
- **A start is saved alone only when the switch was flipped.** An
  untouched blank day that is already a start still asks "Save without a
  temperature?".
- **"No" keeps what she already answered.** After "Yes" to 34.20 °C and
  "No" to "Did bleeding stop?", the next Save asks only the second
  question; any change to the form asks both again.
- **The line under the title is `muted`,** above "No entry yet.".

Seen in headless Chrome at 390 and 360px. At 360px the suggestion wraps
to two lines inside its frame, and nothing is wider than the phone
(`p-day-suggest-360.png`).

### 6.4 Cycles and stats

- Title "Cycle 4, day 8", then "Started Sunday 01/11/2026."
- **Cycle length:** one row of four, Average · Shortest · Longest · Latest,
  with hairlines between them, numbers at 1.625rem/800. Under the row, once:
  "In days, based on 3 completed cycles. The current cycle counts once it
  ends." At 360px or narrower the row becomes 2×2.
- **Bar chart:** one bar per cycle with a known start; gridlines at 7, 14,
  21, 28 and 35 days. The value sits above each bar, and the start date
  below it. The ongoing cycle is a faded, dashed bar labelled "ongoing".
- **List,** newest first: "Cycle 3", "04/10/2026 to 31/10/2026", "28 days".
  The ongoing cycle shows "N days so far". The unknown one shows "Start
  unknown, to 07/08/2026" and "Length unknown". Tapping a row opens that
  cycle in Cycle view.

**In Slice 8** (planned and built 13 December 2026, approved by Pe'er;
`tech-stack.md` §3 and §8; as built, the bars' values have a 3px halo of
the page's white, as the graph's off-scale value has, so a gridline behind
one never strikes it through):
- **Where it is:** `/cycles`. "Cycles" joins "Log out" in the home screen's
  app bar (Settings, in Slice 9, takes "Log out" away). The screen has the
  app bar without links, then "‹ Graph" in `berry`, as the day screen has
  "‹ Back". It goes back to the graph exactly as she left it.
- **The title, by case:**

  | Her cycles | Title | Under it |
  |---|---|---|
  | A known start | Cycle 4, day 8 | Started Sunday 01/11/2026. |
  | The unknown-start cycle | Cycle ? (start unknown) | nothing |
  | No cycle at all | No cycle yet | nothing |

  The day is counted from the device's date, as on the graph.
- **No completed cycle:** no row of numbers, only "Not enough data yet.
  Stats appear once a cycle has ended." (the mock's words). With one: "In
  days, based on 1 completed cycle. …", and the four numbers are the same.
- **The bar chart is our own SVG,** 190px tall, the mock's geometry, and
  nothing on it is tapped. It is one image for a screen reader, "Cycle
  lengths, oldest first", because the list under it says every number.
  - **Every cycle with a known start has a bar,** however many. Bars are 58%
    of their band and at most 46px wide.
  - **The ongoing bar is last, and its band is at least 52px wide,** so the
    word "ongoing" (45px) never covers the bar before it. The other bands
    share the rest.
  - **The values above the bars show while a band is at least 17px**
    (a two-digit value is 15px): about 15 cycles at 360px. Narrower, only
    the list has them. "ongoing" always shows.
  - **The start dates (dd/mm/yyyy, 65px) thin**: from the latest back, a
    date shows when it is at least 6px clear of the one after it. The
    latest one keeps inside the phone's edge.
  - **The axis:** gridlines every 7 days from 0 to at least 35, rising by
    sevens to fit the longest bar, **to at most 49**. A longer bar, ongoing
    or not, reaches the top and is cut by a break mark, two slanted ink
    lines on a white gap, with its real length written above it. 49 is our
    choice, not a medical limit: it keeps a 28-day bar at more than half
    the height. As with the fever marker (§6.1), one long cycle must not
    flatten the others.
- **The list's rows** are buttons, at least 56px tall. A row of the current
  cycle opens `/?view=cycle` (the current cycle, its latest days); any other
  row `/?view=cycle&cycle=<its start>`, and the unknown-start cycle's
  `cycle=<her first entry>`. The phone's Back then returns to this screen.
  **Days before a known first start are not a row** (`spec-v1.md` §10).
- **"Every cycle" goes** when there is nothing to list: no bar chart without
  a known start, no list without a row.
- **A start after the device's today** (saved, then she flew west) is left
  out, as in Cycle view: the cycle before it is the current one on this
  device.

### 6.5 Settings

Three groups: Units (°C/°F), Measurement time (the current time large, the
history, "Change measurement time"), Account ("Log out", and "Delete
account" in `danger` with "Deleting your account erases every entry and
cycle. It can't be undone.").

**In Slice 9** (planned 13 December 2026, approved by Pe'er;
`tech-stack.md` §3 and §8). The mock shows the three groups and nothing
after a tap. What it leaves open:

- **Where it is:** `/settings`. The graph's app bar becomes "Cycles
  Settings": Settings takes "Log out"'s place (§6.1), and "Log out" moves
  into the Account group. The screen has the app bar without links, then
  "‹ Graph" in `berry`, as Cycles has, back to the graph as she left it.
- **Units** is the segmented control, saved the moment it is tapped: no
  Save button and no toast, because the control already shows what was
  done. While it saves, it can't be tapped again. If the save fails, it
  goes back to the unit she had, with "Can't reach the server. Check your
  connection and try again." under it in `danger`.
- **Measurement time.** The time in effect is large (2rem, weight 800), and
  one line under it says since when:

  | Her rows | Under the time |
  |---|---|
  | Only onboarding's | Readings taken earlier or later are adjusted to this time. |
  | A change, started | Since Wednesday 01/04/2026. Readings taken earlier or later are adjusted to this time. |
  | A change starting after the device's today | From Monday 14/12/2026. Until then, 07:00. |

  The mock's "Since you joined" is dropped: the onboarding time also
  covers days she backfilled from before she joined (`fam-rules.md` §4).
  The large time is the latest row's, even before it starts, because the
  latest row is what a change is checked against.
- **"Earlier"**, with more than one period: a small heading, then one line
  per earlier period, newest first, "07:15, 01/02/2026 to 31/03/2026", and
  for onboarding's, "07:00, until 31/01/2026".
- **"Undo this change"**, a `berry` text button under the time, only when
  there is a change. It asks in place, as every question does (§5):
  "Undo the change to 06:30? From 01/04/2026, readings are adjusted to
  07:00 again." with "Keep it" and "Undo it". Then the toast "Change
  undone".
- **"Change measurement time"** (secondary button) opens the form in its
  place:
  - "New time", a time box, empty: as in onboarding, a time that decides
    adjusted values has to be one she chose.
  - "Last day of 06:30" (the time in effect), a date box, empty. It
    refuses a date after the device's today, and one before the current
    period's start, in the date box's own words ("Pick 01/04/2026 or a
    later date.").
  - With both filled, one line says what saving will do: "From Thursday
    02/04/2026, readings are adjusted to 07:15." This is where a change
    dated in the past shows that it re-adjusts readings already logged.
  - The same time as now is refused under the time box: "That's already
    your measurement time."
  - "Save change" (primary) and "Cancel" (secondary). Saved: the form
    closes, the history shows the change, and the toast says
    "Measurement time changed", by §7's rule.
- **Account:** "Signed in as" her address, in `muted`; "Log out"
  (secondary); "Delete account" (the danger button) with the mock's line
  under it.
- **"Delete account" asks in place,** like "Delete entry": "Delete your
  account? Your entries, cycles and settings are erased, and so is your
  login. This can't be undone." with "Keep my account" (focused) and
  "Delete everything". Rejected: typing the password again. It would
  guard against someone holding her unlocked phone, at the cost of
  another Supabase call and a password field on this screen; two taps,
  with specific words, match the day screen's delete.
- **After the deletion** she is logged out, and the log-in screen shows the
  toast "Account deleted". If her data was erased but her login wasn't,
  the question is replaced with "Your entries are erased, but your login
  couldn't be removed just now." and "Try again". If nothing was deleted
  (offline), "Nothing was deleted. Check your connection and try again."

## 7. Dates and words

- **Dates show as dd/mm/yyyy,** as in Israel (Pe'er, 8 November 2026). With
  room, the weekday in words comes first: "Sunday 08/11/2026". The graph's
  date row shows the day of the month only.
- **Times are 24-hour,** "07:05".
- **Temperatures always have two decimals and a unit,** "36.55 °C".
- **A control's name stays the same through the flow:** "Save entry" gives
  "Entry saved"; "Delete entry" gives "Entry deleted".
- **Questions offer specific answers:** "Save without" / "Add a
  temperature", "Yes, save it" / "No, fix it", "Yes, it stopped" / "No".
- **Estimates say so:** every adjusted value is labelled an estimate
  (`project-brief.md`, principle 3).

## 8. Motion and access

- **Motion only answers a person's action:** the popup rises, the
  cycle-start frame appears, the "Show all fields" chevron turns. Nothing
  moves on its own. `prefers-reduced-motion` turns all of it off.
- **Focus is visible:** a 3px `berry` outline.
- **Targets are at least 44px,** except the graph's columns, which are full
  height but as wide as a day.
- **Every graph column has a label,** for example "07/11/2026: 36.32 °C".
  The popup is a labelled dialog, and Escape closes it.

## 9. Notes for the slices

- **Date boxes.** A phone's native date picker shows dates in the phone's
  own format, and the page can't change that. So the box shows its own
  dd/mm/yyyy text, with the real `<input type="date">` stretched over it at
  opacity 0. A tap opens the native picker. On a computer, call
  `showPicker()` on click.

  **`min` and `max` don't block bad dates on a phone.** This note first said
  they did. *Measured on `/design` (12 November 2026):* a computer's picker
  greys out the dates beyond them, but the pickers on an Android phone and
  an iPhone let any date be picked. So the box checks each pick itself
  (`dateRangeProblem` in `frontend/src/lib/date.ts`): a date outside the
  limits is **refused**, the box keeps the date it had, and a line under it
  says the rule ("Pick a date up to 12/11/2026."). Chosen by Pe'er over
  snapping to the nearest allowed date, which would show a date she didn't
  pick. Slice 4's "no future dates" and AC-11 (Slice 6) rely on this, and
  the server still refuses a bad date whatever the page does.
- **Time boxes** (built in Slice 3). A phone set to a 12-hour clock shows
  "7:05 AM" in a native time input, and §7 says 24-hour. So the time box
  does what the date box does: its own "07:05" text, with the real
  `<input type="time">` invisible on top. Its value is always `HH:MM`,
  whatever the phone shows. *Checked by Pe'er on an Android phone
  (14 November 2026), on `/design`:* the picker that opens is the phone's
  own, 24-hour on his, and the box read "18:45". *Not checked yet:* an
  iPhone, and a phone set to a 12-hour clock, where the picker may offer AM
  and PM (the box's own text is 24-hour either way). Rejected: two lists, hours and minutes
  (a 60-item list); typed text (a phone's number pad has no colon).
- **The sticky Save bar and a phone's keyboard.** *Measured on Pe'er's
  Android phone (16 November 2026):* with the keyboard open, the bar sits
  under the keyboard, and a scroll brings it back. Accepted by Pe'er.
  *Not checked:* an iPhone. `index.html` doesn't set `viewport-fit=cover`,
  so `env(safe-area-inset-bottom)` is 0 there, and whether the home bar
  overlaps Save is unknown.
- **The rows under the graph with Recharts.** *Unverified:* the mock draws
  its own SVG. In Recharts they could be a custom X-axis tick with four
  lines, or an HTML grid below the chart that uses the plot's exact left
  and right margins. The spike didn't try either; Slice 6 measures it, with
  screenshots at 14 and 90 days.
  *Planned in Slice 6 (3 December 2026):* a third way joins the two, rows
  drawn in the chart's own SVG from Recharts' plot area and scale. All
  three are tried on a throwaway branch at 14 and 90 days, 390 and 360px,
  and Pe'er picks from the screenshots and the measured alignment
  (`tech-stack.md` §8).
  *Picked by Pe'er (6 December 2026): the third,* one SVG as in the mock.
  *Built in PR 7* (`components/Chart.tsx`) and measured on `/design`
  (`deploy/browser-check/chart.mjs`): every row mark within 0.02px of its
  dot, at 7 to 90 days and 390 and 360px (`tech-stack.md` §8).
- **The popup layout** is a flex column with a fixed height. The middle has
  `flex: 1; min-height: 0; overflow-y: auto`; without `min-height: 0` it
  grows instead of scrolling. The scroll shadows are four layered
  backgrounds (`local` covers over `scroll` shadows), with no script.
- **Swipe:** the sheet has `touch-action: pan-y`, so a sideways drag stays
  with the page while vertical scrolling still works. *Built in Slice 6:*
  its scrolling middle needs `pan-y` too, because `touch-action` isn't
  inherited; without it, a swipe that starts over the details goes to the
  browser.
- **Notes are text,** never markup. React escapes them by default; never
  use `dangerouslySetInnerHTML` for them.
- **The font files:** an npm package, imported in `main.tsx` (§10).

## 10. Open

- ~~**Where the font files come from.**~~ **Decided in the design foundation
  (12 November 2026):** the npm package
  `@fontsource-variable/atkinson-hyperlegible-next` 5.3.0, pinned exactly.
  It is SIL Open Font Licence 1.1, has no dependencies, and holds only CSS
  and font files. One **variable** file covers every weight from 200 to 800
  (the design uses 400, 500, 700 and 800). Measured:
  - the Latin file is **34.0 KB**, and its declared range covers "°", "‹ ›",
    "…" and "−";
  - a Latin-extended file (19.1 KB) ships too, but a browser fetches it only
    for a character in its range;
  - the server sends both as `font/woff2`, immutable and not gzipped, and the
    CSP needed no change.

  Only the upright style is imported; there is no italic. In CSS the family
  is "Atkinson Hyperlegible Next Variable". Rejected: committing the `.woff2`
  (a binary in Git whose origin is only a note; the lockfile's checksum is
  better evidence).
- ~~**The rows under the graph in Recharts**~~ (§9) — drawn in the
  chart's own SVG, picked by Pe'er on 6 December 2026 and built in
  Slice 6.
- **On a computer,** the spec puts the legend permanently in the top-right
  corner. The mock is phone-only, so the wide layout is still undrawn.
- **Onboarding, sketched in the Slice 3 plan and built as sketched**
  (14 November 2026; not in the mock; `pages/OnboardingPage.tsx`). One column, like the sign-in screens, with one primary button:

  ```
   Madam
   Set up your chart
   Two questions, then you can start.

   When did your current cycle start?
   Day 1 is the first day of your period.
   [ I know the date ]  [ I don't know ]      option buttons, none chosen
   ┌────────────────────────────────┐
   │ Cycle start                    │        date box, shown only after
   │ dd/mm/yyyy                     │        "I know the date"; up to today
   └────────────────────────────────┘

   What time do you usually take your temperature?
   A reading taken earlier or later is adjusted to this time.
   ┌────────────────────────────────┐
   │ Measurement time               │        time box, empty
   │ hh:mm                          │
   └────────────────────────────────┘

   [         Start charting         ]        primary button
   Log out                                   link
  ```

  - **"I don't know" is one of two option buttons, and neither starts
    chosen,** so the answer is always a deliberate tap. It is a full answer
    in the spec, not a way out. Choosing it replaces the date box with:
    "That's fine. Cycle days will show as "?" until you mark the start of
    your next cycle." Rejected: a switch beside the date box (off would read
    as "I know", with no date); a small link under the box (easy to miss).
  - **The time starts empty.** A prefilled 07:00 left untouched would be
    saved as hers, and it decides every adjusted value from then on
    (`spec-v1.md` §4).
  - What is missing is said under the control it belongs to, in `danger`,
    when she taps the button; the button is never greyed out.
  - The words live in `frontend/src/lib/onboardingText.ts`. Pe'er used the
    screen on production and changed none.
  - Two things the sketch didn't show: a refusal from the server appears
    under the control it is about, in the page's own words, and goes when
    she changes anything; and when her account can't be read at all she
    gets "Try again" and "Log out", never a blank screen.
  - Screenshots of every state: `deploy/browser-check/screenshots/`
    (`p-onboarding*.png`).
- **Screen not drawn:** the measurement-time change flow. It uses the
  components above; Slice 9 sketches it in its plan.
  ~~Sign-up~~ was built in Slice 2 without a mock: Log in, Create account,
  Forgot password, Choose a new password, and "Check your email", each one
  column with a title, fields, one primary button and links
  (`frontend/src/pages/`). Pe'er checked them on a phone. Their words are in
  `frontend/src/lib/authText.ts`.
- ~~**The first user's readability check**~~ — done on `/design`'s chart
  before Slice 6's graph shipped (`build-order.md` §6, 7 December 2026).
  Pe'er approves the design; her check was about readability, not taste.
