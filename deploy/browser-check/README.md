# Browser checks

Scripts that use the screens the way a person on a phone does: they type,
tap, read what the screen says and take screenshots, in a real (headless)
Chrome at a 390px width. They were written to verify Slice 2 and caught two
bugs that types, lint and unit tests could not see: a control stretched
across the screen, and a second tab stranded on "Choose a new password".

| Script | What it covers |
|---|---|
| `auth-screens.mjs` | Log in, Create account, Forgot password, expired links, the signed-in page with a session the server rejects, Log out, and the browser's Back button. Until Slice 10 it also checked the `/design` gallery; those checks now run on the screens that use each piece |
| `auth-first-use.mjs` | The second tab during a password reset, "this email already has an account", "Send it again" and its one-minute wait, on sign-up and on reset |
| `onboarding.mjs` | The onboarding screen in every state: nothing answered, each answer, each limit on the date, a slow answer, each refusal the server can give, an account that can't be read, and the half hour after midnight in Israel. Staged: see below |
| `onboarding-real.mjs` | Onboarding once, for real: a test account logs in, answers, and the real server stores it. Only with `make browser-check` |
| `day.mjs` | The day screen in every state: an empty day, an entry, the live line, the three questions (two in a row, and a change forgetting the answers), the line under the title, the cycle-start switch and what it says (AC-5, AC-6), a start saved alone or with an entry, each refusal, the date box as the way between days, addresses that aren't a day, a lost connection, and a screen left open past midnight. Also the form's pieces where she uses them (Slice 10): Bleeding's one answer, clearing by tap and by the space bar, the switch's words, the temperature box, the notes box, Show all fields and the keyboard, the cervix rows, and Delete entry's look. Staged, like `onboarding.mjs` |
| `day-real.mjs` | The day screen for real: the test account saves days and cycle starts through the screen, and the real server asks its three questions, suggests a cycle (AC-5, AC-6, AC-7), renumbers the days after a start marked earlier (AC-8), and stores the answers. It clears the eleven days it uses first, and prints how long `GET` takes. It onboards the account through the API if it hasn't been, so it also runs alone |
| `chart.mjs` | How the chart is drawn, on the real screens over made-up days, with the page's clock pinned to 08/11/2026: the home graph's alignment of dots, rows and columns at 7, 14, 30 and 90 days and at 390 and 360px, the line's runs, rings, raw readings, markers for readings off the scale, the legend, taps and keys (each tap opens the day popup), and every colour a token, the controls' and the legend's included. Cycle view's width: current cycles of 1, 3, 28, 60 and 150 days, never fewer than 14 columns, and three-digit days kept apart (Slice 7). The Cycles screen's bar chart over made-up histories of 4 to 66 cycles, one of 150 days and a current one on day 120: one bar per cycle, no label overlapping another or past the phone's edge, cut bars marked, every colour a token (Slice 8). Staged since Slice 10; until then it measured the `/design` gallery |
| `graph.mjs` | The home screen's graph over 100 made-up days: the presets, ‹ › and where they stop, Custom and its refusals (AC-11), addresses typed or saved, the legend and "Show raw readings" kept on the device (AC-15), the day popup (what it shows on each kind of day, stepping with ‹ ›, ← → and real swipes at one fixed height, paging past the graph's edge while it waits, Close, Escape, the scrim and Back, the focus, "Show day" and Back to the same popup), today's entry saved and drawn, reading again when the tab returns, the failures, and 360px. Also the legend's switch, which has nothing to say, so no message's place (Slice 10, from the gallery). Staged |
| `cycle.mjs` | Cycle view over made-up histories (Slice 7): the toggle and what it reads, ‹ › through the cycles (AC-18, AC-19), the days before the first start, no start and no entry at all (AC-20), a 150-day cycle in parts (AC-21), addresses typed or saved, the popup on a cycle's page and its steps into the next cycle (AC-22), a start added on the popup's day or deleted elsewhere (AC-23), loading, the failures, and 360px. Staged |
| `stats.mjs` | The Cycles screen over made-up histories (Slice 8): the app bar's Cycles, the title, the four statistics and their note (AC-24), the bars (AC-25), the list and its rows opening Cycle view, Back and "‹ Graph" (AC-26), "I don't know" until a cycle completes (AC-12), an earlier start changing the statistics on return to the tab (AC-8, vector A9), no cycle at all, a failed read, and the statistics two by two at 360px |
| `settings.mjs` | The Settings screen over a staged server that keeps her periods (Slice 9): the graph's app bar's Settings, onboarding's time alone, the unit saved on tap and put back on a failure, the change form's refusals and sentence, a saved change and its history, the server's refusals, undo and its question, a change that starts tomorrow, three periods, a failed read with Log out still there, 360px, "‹ Graph", Log out, and Log out with no connection (still logged out here); Delete account: the question, "Keep my account", nothing deleted (offline, a 500), the login left (a 502) and "Try again", then "Account deleted" on the log-in screen with no session left. Also, from the gallery (Slice 10): the segmented control's width and tap area, the time box, and the toast: its place, a tap through it, its 2.2 seconds, and a second one replacing it |
| `graph-real.mjs` | The graph for real: the test account's fourteen days are cleared and saved through the API, and the graph draws the real server's answer (AC-3, AC-10, AC-13, AC-15). The popup shows the server's numbers, and a start saved through its "Show day" renumbers the graph on the way back, popup still open. It prints how long a 90-day `GET /api/days` takes. It onboards the account if needed, so it also runs alone |
| `cycle-real.mjs` | Cycle view for real: the test account answers "I don't know", its entries and starts are saved through the API and the day screen, and the page walks through what the real `GET /api/cycles` answers (AC-18 to AC-23, AC-8's renumbering). It prints how long that takes. It needs an account with no rows, so it runs only with `make browser-check`, which deletes them once more before it |
| `stats-real.mjs` | The Cycles screen for real: the test account answers "I don't know", its entries are saved through the API and its starts through the day screen, and the screen meets the real `GET /api/cycles` from the unknown-start cycle alone until a cycle completes (AC-12 to its end), then an earlier start renumbers the list and changes the statistics (AC-8). At each step the screen's numbers are the server's. Then a row and Back (AC-26). Needs an account with no rows, like `cycle-real.mjs`, so it runs only when named (Slice 8) |
| `delete-real.sh` and `delete-real.mjs` | An account deleted for real (AC-29), on a throwaway made for the run: the shell makes an `@example.com` user with the admin API, gives it a start, an entry and a time change through our API, and counts its rows as the owner (`rows-of-user.sql`, every table with a `user_id` column, from the catalog); the page logs in, deletes it through Settings, lands on Log in with "Account deleted", the token it held gets 401 from `GET /api/me` and from onboarding, and its password no longer logs in; then the shell counts no row left, and the admin API answers 404. `make browser-check` runs it last (Slice 9) |
| `settings-real.mjs` | Settings for real: the test account onboards at 07:00 and two readings are saved through the API; then, on the Settings screen, a change to 06:30 with last day 31 March (AC-9: 15 March adjusted against 07:00, 2 April against 06:30, by the server and on the day screen), AC-27's refusals on the form and from the server, a last day of 1 April, the earlier change's undo refused and the latest undone; then °F, 97.91 typed on the day screen and shown back on the day screen, the graph and the popup, and 36.62 °C back in °C (AC-28). Needs an account with no rows, so it runs only when named (Slice 9) |

All of them also fail on any Content-Security-Policy violation.

## Running them

They run **by hand, on the development machine**. CI doesn't run them: they
need a browser, and a server with a real Supabase project behind it.

1. In one terminal, start the production image locally (the real CSP, with
   madam-dev's Supabase and the local database):

   ```
   make docker-run
   ```

2. In another:

   ```
   make browser-check
   ```

   or, without the real pass, `sh deploy/browser-check/run.sh`.

Each check prints `PASS` or `FAIL`, and each script ends with `ALL CHECKS
PASSED` or a count. Screenshots land in `deploy/browser-check/screenshots/`.

## Screenshots: which are kept

`.gitignore` leaves the whole folder out, because every run redraws them.
A kept one is added by name with `git add -f`, never with `git add -A`.
The repository is public, so what a picture shows is what decides:

| Prefix | Made by | Kept? |
|---|---|---|
| `p-` | the staged scripts, over made-up data | **Yes**, the ones a change is about |
| `x-` | `auth-first-use.mjs`, staged, with made-up addresses | Yes, as `p-` |
| `r-` | the real passes | **Never.** They show the test account's address. `deploy/scan-history.sh` checks that none was ever committed |

Anything else in the folder (the graph-rows spike left `rows-*`) is a
leftover. It was never committed, and can be deleted.

To see a check fail on purpose, point the staged ones at a server that has
the bug. The stranded-tab check was first run against production while
production still had it:

```
sh deploy/browser-check/run.sh https://madam-966460417479.europe-west1.run.app
```

## Staged, and real

Some things can't be produced with real requests, or shouldn't be: an
account for every run, an email, a server error on demand. So the scripts
**stage** them. Chrome's debugging protocol lets a script pause a request
the page makes and answer it itself, put a session into the page's storage,
and set the page's clock and time zone.

The made-up session goes into `localStorage` before the app first starts,
from a page of the app's origin that runs none of its code:
`/api/not-a-route`, which the router answers with a JSON 404, a rule that
`router_test.go` and the smoke test keep. Each staged script names it
`DOORWAY`. Until Slice 10 that page was the `/design` gallery. Measured
then: Chrome gives the 404 page its own `localStorage`, and it breaks no
CSP rule.

`onboarding.mjs` is staged throughout. Its signed-in person is a made-up
session, and it answers `GET /api/me` and `POST /api/onboarding` itself. So
it can show the page a 409, a 422, a lost connection and a slow answer, and
it reads the exact JSON the page sends. What it can't show is whether the
page and the server agree.

`day.mjs` is staged the same way, for `GET /api/me` and `GET` and `PUT
/api/days/{date}`, and also moves the page's clock past midnight while the
day screen is open.

`cycle.mjs` and `graph.mjs` are staged too, over made-up histories.

`onboarding-real.mjs`, `day-real.mjs`, `graph-real.mjs`, `cycle-real.mjs`,
`stats-real.mjs` and `settings-real.mjs` are the opposite: nothing staged. Each logs in as a real
account, and the page's token, our API and the database all meet. They also
send that real token straight at the endpoints: a second onboarding must be
a 409, a date three days ahead a 422.

### The test account

One account on madam-dev, made for this and nothing else:

1. In madam-dev's dashboard: Authentication → Users → Add user → Create new
   user. An address of yours, a password of letters and digits (at least 8,
   with a letter and a digit), and "Auto Confirm User" on. No email is sent.
2. Copy the new user's UID from the list.
3. Add three lines to `.env` (names in `.env.example`):
   `MADAM_CHECK_EMAIL`, `MADAM_CHECK_PASSWORD`, `MADAM_CHECK_USER_ID`.

Onboarding happens once per account. So before each run `make browser-check`
deletes that user's rows from the **local** database, as the owner; the
cascade removes everything of hers. It does so a second time before
`cycle-real.mjs` and a third before `stats-real.mjs`, whose cycles depend on
every row she has, and a fourth before `settings-real.mjs`, which needs
onboarding's time alone (the app can't remove a time change). The identity stays in madam-dev. This is
why the real pass needs `make docker-run` with the default `DB=local`: with
`DB=dev` her rows would be in madam-dev, where nothing resets them, and the
second run would stop with "already onboarded".

The password reaches the script through the environment (`WSLENV`, which
names the variables WSL hands to a Windows program). It is typed into the
page and never printed, logged or put on a command line.

### The throwaway account

`delete-real.sh` deletes an account for real, so it never uses the test
account. It makes its own on madam-dev each run, with the admin API and
the secret key (`MADAM_DEV_SECRET_KEY`, which make reads from `.env`):
`delete-check-<random>@example.com`, a random password of letters and
digits, confirmed, so no email is sent. The key reaches curl on stdin, as
a config line written by the shell's built-in `printf`, so it is never in
a program's arguments. Only the throwaway's address and password reach
Windows' Node, as `MADAM_DELETE_EMAIL` and `MADAM_DELETE_PASSWORD`;
`delete-real.mjs` refuses any address that isn't `@example.com` or is the
test account's. If anything fails halfway, a `trap` deletes the login and
the local rows, and says so.

## What they need

This setup is specific to the development machine: WSL, with **Chrome and
Node 22 or newer installed on the Windows side** (WSL itself has no
browser). `run.sh` copies the scripts to Windows' temp folder and runs them
with Windows' Node, because Chrome's debugging port listens on Windows' own
localhost, which WSL can't reach. On another machine, run the `.mjs` files
with any Node 22+ and change the `CHROME` path at the top of each.

There is no dependency: the scripts speak Chrome's debugging protocol over
Node's built-in `WebSocket`.

## What they do to madam-dev

Almost nothing, and nothing lasting:

- a few log-ins with a wrong password, and one reset request, for an
  address that has no account (`nobody-here@example.com`);
- every sign-up and "send again" is answered by the script itself and
  never reaches Supabase, so **no email is sent**;
- `delete-real.sh` creates one throwaway `@example.com` user per run with
  the admin API, and deletes it, through the screen or, on a failure, in
  its `trap`;
- `onboarding.mjs` sends one log-out for its made-up session, which
  Supabase refuses;
- each real pass logs the test account in and out, once.

Run against production the staged scripts do the same there; the wrong
log-ins count toward Supabase's rate limit for a few minutes. **The real
pass is never pointed at production:** its account exists only on
madam-dev.

## When a screen changes

The checks look for the words on the screen. Changing a message or a label
means changing it here too, and a failing check after such a change is the
reminder.
