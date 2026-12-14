// Browser check 6: the day screen once, for real. A test account logs in
// through the page, saves days and cycle starts through the screen, and the
// real server asks its questions and stores the answers. It is the one
// check where the day screen, a real token, our API and the database all
// meet; day.mjs covers every other state with staged answers.
//
// It needs the same test account as onboarding-real.mjs (README.md):
// MADAM_CHECK_EMAIL and MADAM_CHECK_PASSWORD. The password is typed into
// the page and never printed. If the account hasn't onboarded, this script
// onboards it through the API, so it runs alone as well as after
// onboarding-real.mjs. It clears the eleven days it uses (today and the ten
// before it) of entries and cycle starts before it starts, and saves a
// plain entry on the first of them, so nothing older can change what the
// cycle rules see. It touches nothing else of the account's.
//
// Against `make docker-run` with the default DB=local only: the identity
// is madam-dev's, the rows are local. Never against production.
//
//   node day-real.mjs <folder for screenshots> [BASE]
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BASE = process.argv[3] ?? "http://localhost:8080";
const OUT = process.argv[2];
const PORT = 9333;
const EMAIL = process.env.MADAM_CHECK_EMAIL;
const PASSWORD = process.env.MADAM_CHECK_PASSWORD;
if (!EMAIL || !PASSWORD) {
  console.log("STOPPED: MADAM_CHECK_EMAIL and MADAM_CHECK_PASSWORD are not set (README.md)");
  console.log("1 CHECK(S) FAILED");
  process.exit(1);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), "madam-cdp-"))}`, "--no-first-run", "--disable-gpu", "about:blank"], { stdio: "ignore" });

let version;
for (let i = 0; i < 100 && !version; i++) {
  try { version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); } catch { await sleep(100); }
}
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let nextId = 1;
const pending = new Map();
const consoleLines = [];
ws.addEventListener("message", (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
  } else if (msg.method === "Log.entryAdded") {
    consoleLines.push(`[${msg.params.entry.level}] ${msg.params.entry.text}`);
  } else if (msg.method === "Runtime.consoleAPICalled") {
    consoleLines.push(`[console.${msg.params.type}] ${msg.params.args.map((a) => a.value ?? a.description).join(" ")}`);
  }
});
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = nextId++;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params, sessionId }));
});
const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
const S = (method, params) => send(method, params, sessionId);
await S("Page.enable"); await S("Runtime.enable"); await S("Log.enable");
// A phone: 390 CSS pixels wide, which plain headless mode can't do.
await S("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

async function js(expression) {
  const r = await S("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}
async function waitFor(expression, what, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await js(`Boolean(${expression})`)) return true;
    await sleep(100);
  }
  console.log(`   (timed out waiting for: ${what})`);
  return false;
}
const settled = `document.querySelector("h1") && !document.body.innerText.includes("Loading…")`;
async function goto(path) {
  await S("Page.navigate", { url: BASE + path });
  await sleep(150);
  await waitFor(settled, `page ${path}`);
}
const q = JSON.stringify;
// The home screen is the graph: its presets are its surest sign.
const HOME_GRAPH = `Boolean(document.querySelector('[role="radiogroup"][aria-label="Range in days"]'))`;
const onHome = () => js(HOME_GRAPH);
async function type(label, text) {
  await js(`(() => { const l = [...document.querySelectorAll("label")].find((l) => l.textContent.trim() === ${q(label)});
    if (!l) throw new Error("no field labelled " + ${q(label)}); const i = document.getElementById(l.htmlFor); i.focus(); i.select(); })()`);
  await S("Input.insertText", { text });
}
async function click(text) {
  await js(`(() => { const b = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === ${q(text)});
    if (!b) throw new Error("no button " + ${q(text)}); b.focus(); b.click(); })()`);
  await sleep(150);
}
async function choose(text) {
  await js(`(() => { const l = [...document.querySelectorAll("fieldset label")].find((l) => l.textContent.trim() === ${q(text)});
    if (!l) throw new Error("no answer " + ${q(text)}); l.click(); })()`);
  await sleep(100);
}
async function pick(type, value) {
  await js(`(() => { const i = document.querySelector('input[type="${type}"]');
    if (!i) throw new Error("no ${type} input on the screen");
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, ${q(value)});
    i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); })()`);
  await sleep(100);
}
const bodyText = () => js(`document.body.innerText`);
const h1 = () => js(`document.querySelector("h1")?.textContent ?? ""`);
const has = async (s) => (await bodyText()).includes(s);
async function shot(name) {
  const { data } = await S("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  writeFileSync(join(OUT, name + ".png"), Buffer.from(data, "base64"));
}
let failed = 0;
function check(name, ok, detail = "") {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : "\n        got: " + detail}`);
}
// A call to our own API from inside the page, with the token the page
// holds, as the page's own calls are made. Returns the status and the body.
const api = (method, path, body) => js(`(async () => {
  const token = JSON.parse(localStorage.getItem("madam.auth")).access_token;
  const res = await fetch(${q(path)}, { method: ${q(method)}, cache: "no-store",
    headers: { Authorization: "Bearer " + token${body === undefined ? "" : `, "Content-Type": "application/json"`} }${body === undefined ? "" : `, body: ${q(JSON.stringify(body))}`} });
  return { status: res.status, body: await res.json().catch(() => null) };
})()`);
const deviceDay = (offset) => js(`(() => { const d = new Date(); d.setDate(d.getDate() + ${offset});
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); })()`);

// ---- the day screen's own pieces ----
const path = () => js(`location.pathname`);
const hasButton = (text) => js(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === ${q(text)})`);
// The graph's sticky button: "Add today's entry", or "Edit today's
// entry" once today has one. Either opens today.
async function openToday() {
  await waitFor(HOME_GRAPH, "the graph");
  await click((await hasButton("Edit today's entry")) ? "Edit today's entry" : "Add today's entry");
}
const temperatureInput = `document.querySelector('input[inputmode="decimal"]')`;
const fieldValue = (label) => js(`(() => { const l = [...document.querySelectorAll("label")].find((l) => l.textContent.trim() === ${q(label)}); return l ? document.getElementById(l.htmlFor).value : null; })()`);
const boxText = (type) => js(`document.querySelector('input[type="${type}"]')?.closest("label").innerText ?? "(no ${type} box)"`);
const liveLine = () => js(`document.getElementById(${temperatureInput}?.getAttribute("aria-describedby")?.split(" ")[0] ?? "")?.textContent ?? "(no line)"`);
const toast = () => js(`document.querySelector('[role="status"]')?.textContent ?? null`);
const ddmmyyyy = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const chosen = () => js(`[...document.querySelectorAll("fieldset input:checked")].map((i) => i.closest("label").textContent.trim())`);
const moreState = () => js(`(() => { const d = document.querySelector("details"); return d ? (d.open ? "open: " : "closed: ") + d.querySelector("summary").textContent : "(no details)"; })()`);
// An answer of the question in the Save bar ("Delete entry" is also the
// link that asks).
async function answer(text) {
  await js(`(() => { const b = [...document.querySelectorAll('[role="group"] button')].find((b) => b.textContent.trim() === ${q(text)});
    if (!b) throw new Error("no answer " + ${q(text)}); b.focus(); b.click(); })()`);
  await sleep(150);
}
// "07:05" plus 45 minutes, within the day.
// ---- the cycle-start switch and the line under the title (Slice 5) ----
const titleLines = () => js(`[...document.querySelector("h1").parentElement.querySelectorAll("p")].map((p) => p.textContent)`);
// The server's "cycle" in the page's words (design-brief §6.3), to compare
// with what the page shows.
const lineFor = (cycle) => cycle.day.kind === "in_cycle" ? `Cycle ${cycle.day.number}, day ${cycle.day.day}`
  : cycle.day.kind === "unknown" ? "Cycle ? (start unknown), day ?" : null;
const theSwitch = `document.querySelector('input[role="switch"]')`;
async function flip() {
  await js(`${theSwitch}.click()`);
  await sleep(150);
}
const switchOn = () => js(`${theSwitch}.checked`);
const BLUSH = "rgb(255, 234, 243)";
// "" when the switch has nothing to say; its message, framed, when it has.
const switchSays = () => js(`(() => { const s = ${theSwitch}; const box = s.closest("div").parentElement;
  const text = box.querySelector("p")?.textContent ?? "";
  return getComputedStyle(box).backgroundColor === ${q(BLUSH)} ? text : text === "" ? "" : "(unframed) " + text; })()`);
const focusOnChosenBleeding = () => js(`(() => { const e = document.activeElement;
  return e?.type === "radio" && e.checked && e.closest("fieldset")?.querySelector("legend")?.textContent === "Bleeding" ? "Bleeding: " + e.closest("label").textContent : "elsewhere"; })()`);
const home = (message) => waitFor(`location.pathname === "/" && document.querySelector('[role="status"]')?.textContent === ${q(message)}`, `home, saying ${message}`);
const SUGGESTION = "You logged bleeding. If your period started on this day, turn this on.";

const later = (hhmm, minutes) => {
  const total = (Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5)) + minutes) % (24 * 60);
  return String(Math.floor(total / 60)).padStart(2, "0") + ":" + String(total % 60).padStart(2, "0");
};

let today, yesterday;
try {
  // ---- log in as the test account, through the page ----
  await goto("/");
  check("signed out: Log in", (await h1()) === "Log in", await h1());
  await type("Email", EMAIL);
  await type("Password", PASSWORD);
  await click("Log in");
  await waitFor(`["Set up your chart", "You're logged in"].includes(document.querySelector("h1")?.textContent) || ${HOME_GRAPH}`, "a signed-in screen");
  if ((await h1()) === "Log in") {
    throw new Error("the test account could not log in: check MADAM_CHECK_EMAIL and MADAM_CHECK_PASSWORD, and that the server uses madam-dev");
  }
  if ((await h1()) === "Set up your chart") {
    const onboarded = await api("POST", "/api/onboarding", { cycle_start_unknown: true, measurement_time: "07:05" });
    check("not onboarded yet: onboarded through the API", onboarded.status === 200, q(onboarded));
    await goto("/");
  }
  check("signed in, past onboarding: the graph", await waitFor(HOME_GRAPH, "the graph"), await h1());

  today = await deviceDay(0);
  yesterday = await deviceDay(-1);
  const usedDays = [];
  for (let offset = -10; offset <= 0; offset++) usedDays.push(await deviceDay(offset));
  let cleared = 0;
  for (const date of usedDays) {
    if ((await api("DELETE", `/api/days/${date}/entry`)).status === 204) cleared++;
  }
  check("the eleven days this pass uses start with no entry (DELETE: 204 each)", cleared === usedDays.length, `${cleared} of ${usedDays.length}`);

  // Whatever onboarding left (a start today after onboarding-real.mjs, or
  // "I don't know" when this runs alone), the screen words what the real
  // server says about today.
  const todayCycle = (await api("GET", `/api/days/${today}`)).body?.cycle;
  await goto(`/day/${today}`);
  check(`today's line is the real server's cycle, in the page's words (${q(todayCycle?.day)}, start: ${todayCycle?.is_start})`,
    q(await titleLines()) === q([lineFor(todayCycle), "No entry yet."].filter((l) => l !== null)), q(await titleLines()));
  check("…and the switch shows whether today is a start", (await switchOn()) === todayCycle?.is_start);
  await goto("/");

  let unstarted = 0;
  for (const date of usedDays) {
    if ((await api("PUT", `/api/days/${date}`, { cycle_start: false })).body?.cycle?.is_start === false) unstarted++;
  }
  check("…and no cycle start (a start alone, false: 200 each)", unstarted === usedDays.length, `${unstarted} of ${usedDays.length}`);
  // A plain entry on the first day: the most recent entry before any of the
  // others is then this pass's own, and isn't bleeding.
  const fence = await api("PUT", `/api/days/${usedDays[0]}`, { entry: { bleeding: "none", disturbances: [], symptoms: [] }, confirmed: ["no_temperature", "bleeding_stopped"] });
  check(`a plain entry on ${usedDays[0]}, before the rest`, fence.status === 200 && fence.body?.entry?.bleeding === "none", q(fence));
  const empty = await api("GET", `/api/days/${today}`);
  check("the real server: today has no entry, and a usual time", empty.status === 200 && empty.body?.entry === null && /^\d\d:\d\d$/.test(empty.body?.fixed_time ?? ""), q(empty));
  const fixed = empty.body.fixed_time;

  // ---- today's entry, through the screen ----
  await openToday();
  await waitFor(settled, "today's entry");
  check("Today's entry opens today's address", (await path()) === `/day/${today}` && (await h1()) === "Today's entry", `${await path()} ${await h1()}`);
  check("…says it has no entry, and starts at her usual time", (await has("No entry yet.")) && (await boxText("time")).includes(fixed), `${fixed} / ${await boxText("time")}`);

  // AC-14, against the real server: 34,2 is asked about.
  await type("Temperature", "34,2");
  await click("Save entry");
  check("AC-14: the real server asks about 34.20 °C", await waitFor(`document.body.innerText.includes("34.20 °C is unusual. Is it correct?")`, "the question"), await bodyText());
  const asked = await api("GET", `/api/days/${today}`);
  check("…and has stored nothing yet", asked.body?.entry === null, q(asked.body));
  await click("Yes, save it");
  check("\"Yes, save it\": saved, back home, saying so", await waitFor(`location.pathname === "/" && document.querySelector('[role="status"]')?.textContent === "Entry saved"`, "home and the toast"), `${await path()} ${await toast()}`);
  await shot("r-day-saved");
  const saved = await api("GET", `/api/days/${today}`);
  check("the real server holds 34.20 °C at her usual time", saved.body?.entry?.temperature?.hundredths === 3420 && saved.body?.entry?.temperature?.unit === "celsius" && saved.body?.entry?.measured_at === fixed && saved.body?.entry?.bleeding === "none", q(saved.body));

  // ---- AC-13 and AC-4: yesterday, reached with the date box ----
  await openToday();
  await waitFor(settled, "today's entry again");
  check("today opens with what was saved", (await fieldValue("Temperature")) === "34.20" && !(await has("No entry yet.")), String(await fieldValue("Temperature")));
  await pick("date", yesterday);
  await waitFor(`location.pathname === "/day/${yesterday}" && ${settled}`, "yesterday");
  check("the date box opens yesterday, which has no entry", (await path()) === `/day/${yesterday}` && (await has("No entry yet.")) && (await boxText("date")).includes(ddmmyyyy(yesterday)), `${await path()} ${await bodyText()}`);
  await choose("Spotting");
  await type("Notes", "From the real pass.");
  await click("Save entry");
  check("AC-13: the real server asks before saving without a temperature", await waitFor(`document.body.innerText.includes("Save without a temperature?")`, "the question"), await bodyText());
  await click("Save without");
  check("\"Save without\": saved", await waitFor(`location.pathname === "/"`, "home"), await path());
  const noTemperature = await api("GET", `/api/days/${yesterday}`);
  check("the real server holds yesterday with no temperature and no time", noTemperature.body?.entry?.temperature === null && noTemperature.body?.entry?.measured_at === null && noTemperature.body?.entry?.bleeding === "spotting" && noTemperature.body?.entry?.notes === "From the real pass.", q(noTemperature.body));

  // AC-4: a date that has an entry opens it.
  await openToday();
  await waitFor(settled, "today's entry");
  await pick("date", yesterday);
  await waitFor(`location.pathname === "/day/${yesterday}" && ${settled}`, "yesterday again");
  check("AC-4: picking a date that has an entry opens that entry", (await fieldValue("Notes")) === "From the real pass." && !(await has("No entry yet.")), String(await fieldValue("Notes")));

  // The line under the temperature, with her real usual time.
  await type("Temperature", "36.62");
  await pick("time", later(fixed, 45));
  check("the line says what 36.62, 45 minutes late, counts as", (await liveLine()) === "Measured 45 min late, so it counts as 36.55 °C. That's an estimate.", await liveLine());
  await shot("r-day-typed");
  await click("Save entry");
  check("a usual temperature is saved without a question", await waitFor(`location.pathname === "/"`, "home"), await bodyText());
  const changed = await api("GET", `/api/days/${yesterday}`);
  check("…replacing yesterday's entry, keeping what wasn't changed", changed.body?.entry?.temperature?.hundredths === 3662 && changed.body?.entry?.measured_at === later(fixed, 45) && changed.body?.entry?.notes === "From the real pass.", q(changed.body));

  // ---- Show all fields, through the screen ----
  await openToday();
  await waitFor(settled, "today's entry");
  await pick("date", yesterday);
  await waitFor(`location.pathname === "/day/${yesterday}" && ${settled}`, "yesterday, for the extra fields");
  check("an entry with nothing extra opens with Show all fields closed", (await moreState()) === "closed: Show all fields", await moreState());
  await js(`document.querySelector("details summary").click()`);
  await sleep(250);
  await choose("Wet");
  await choose("3");
  await type("Secretion description", "Stretches between fingers");
  await choose("Firm");
  await choose("High, open");
  await choose("Bloating");
  await choose("Protected");
  await click("Save entry");
  check("the extra answers are saved without a question", await waitFor(`location.pathname === "/"`, "home"), await bodyText());
  const extra = (await api("GET", `/api/days/${yesterday}`)).body?.entry;
  check("the real server holds every extra answer, and kept the rest", extra?.sensation === "wet" && extra?.secretion_amount === 3 && extra?.secretion_description === "Stretches between fingers"
    && extra?.cervix_firmness === "firm" && extra?.cervix_position === "high_open" && q(extra?.symptoms) === q(["bloating"]) && extra?.intercourse === "protected"
    && extra?.temperature?.hundredths === 3662 && extra?.notes === "From the real pass.", q(extra));
  await openToday();
  await waitFor(settled, "today's entry");
  await pick("date", yesterday);
  await waitFor(`location.pathname === "/day/${yesterday}" && ${settled}`, "yesterday, with its extras");
  check("…and it opens again with the section open and its answers chosen", (await moreState()) === "open: Hide extra fields" && q(await chosen()) === q(["Spotting", "Wet", "3", "Firm", "High, open", "Bloating", "Protected"]), `${await moreState()} ${q(await chosen())}`);
  await shot("r-day-more");

  // ---- Delete, through the screen ----
  await click("Delete entry");
  check("Delete asks first, with yesterday's date", await has(`Delete the entry for ${ddmmyyyy(yesterday)}? This can't be undone.`), await bodyText());
  const stillThere = await api("GET", `/api/days/${yesterday}`);
  check("…and the entry is still on the real server while she is asked", stillThere.body?.entry !== null, q(stillThere.body));
  await answer("Delete entry");
  check("\"Delete entry\": back home, saying so", await waitFor(`location.pathname === "/" && document.querySelector('[role="status"]')?.textContent === "Entry deleted"`, "home and the toast"), `${await path()} ${await toast()}`);
  const gone = await api("GET", `/api/days/${yesterday}`);
  check("the real server has no entry for yesterday now", gone.status === 200 && gone.body?.entry === null, q(gone));
  const kept = await api("GET", `/api/days/${today}`);
  check("…and today's entry is untouched", kept.body?.entry?.temperature?.hundredths === 3420, q(kept.body));

  // ---- cycles (Slice 5), on days this pass cleared ----
  const dayA = usedDays[1], dayF = usedDays[3], dayB = usedDays[5], dayC = usedDays[6], dayD = usedDays[7];

  // A start saved alone, on a day without an entry.
  const startNumber = (await api("GET", `/api/days/${dayA}`)).body?.cycle?.start_number;
  await goto(`/day/${dayA}`);
  check("a cleared day: no entry, and the switch off", (await has("No entry yet.")) && !(await switchOn()), await bodyText());
  await flip();
  check("turned on: the real server's number, in the message", (await switchSays()) === `Cycle ${startNumber} will start on ${ddmmyyyy(dayA)} when you save.`, await switchSays());
  await click("Save entry");
  check("saved alone: back home, saying Cycle start saved", await home("Cycle start saved"), `${await path()} ${await toast()}`);
  const a = (await api("GET", `/api/days/${dayA}`)).body;
  check("the real server holds a start, and still no entry", a?.entry === null && a?.cycle?.is_start === true && a?.cycle?.day?.number === startNumber, q(a));
  const n = startNumber;
  await goto(`/day/${dayA}`);
  check(`its line: Cycle ${n}, day 1`, q(await titleLines()) === q([`Cycle ${n}, day 1`, "No entry yet."]), q(await titleLines()));

  // AC-5: bleeding after a day that wasn't.
  await goto(`/day/${dayB}`);
  check(`four days later: Cycle ${n}, day 5`, (await titleLines())[0] === `Cycle ${n}, day 5`, q(await titleLines()));
  await choose("Spotting");
  check("AC-5, for real: Spotting suggests nothing", (await switchSays()) === "", await switchSays());
  await choose("Bleeding");
  check("AC-5, for real: Bleeding suggests a new cycle, framed", (await switchSays()) === SUGGESTION, await switchSays());
  await shot("r-day-suggest");
  await type("Temperature", "36.40");
  await click("Save entry");
  check("left off, it saves as an entry only", await home("Entry saved"), `${await path()} ${await toast()}`);
  const b = (await api("GET", `/api/days/${dayB}`)).body;
  check("…and the real server holds bleeding, and no start: the suggestion was dismissed", b?.entry?.bleeding === "bleeding" && b?.cycle?.is_start === false, q(b));

  // AC-6: bleeding after bleeding.
  await goto(`/day/${dayC}`);
  await choose("Bleeding");
  check("AC-6, for real: bleeding the day after bleeding suggests nothing", (await switchSays()) === "", await switchSays());
  await type("Temperature", "36.45");
  await click("Save entry");
  check("…and saves without a question", await home("Entry saved"), `${await path()} ${await toast()}`);

  // AC-7, after the temperature's own question.
  await goto(`/day/${dayD}`);
  await type("Temperature", "34,2");
  await click("Save entry");
  check("34.20 °C is asked about first", await waitFor(`document.body.innerText.includes("34.20 °C is unusual. Is it correct?")`, "the first question"), await bodyText());
  await answer("Yes, save it");
  check("AC-7, for real: then Did bleeding stop?", await waitFor(`document.body.innerText.includes("Did bleeding stop?")`, "the second question"), await bodyText());
  check("…and nothing is stored yet", (await api("GET", `/api/days/${dayD}`)).body?.entry === null);
  await answer("No");
  check("\"No\": the focus on the chosen Bleeding button", (await focusOnChosenBleeding()) === "Bleeding: None", await focusOnChosenBleeding());
  await click("Save entry");
  check("…and the next Save asks only the second question: \"No\" kept the first answer", await waitFor(`document.body.innerText.includes("Did bleeding stop?")`, "the second question again") && !(await has("is unusual")), await bodyText());
  await answer("Yes, it stopped");
  check("\"Yes, it stopped\": saved", await home("Entry saved"), `${await path()} ${await toast()}`);
  const d = (await api("GET", `/api/days/${dayD}`)).body;
  check("the real server holds 34.20 °C and None", d?.entry?.temperature?.hundredths === 3420 && d?.entry?.bleeding === "none", q(d));

  // AC-8: a start marked earlier renumbers the days after it.
  await goto(`/day/${dayF}`);
  await flip();
  await click("Save entry");
  check(`AC-8: a start marked two days after ${ddmmyyyy(dayA)}, alone`, await home("Cycle start saved"), `${await path()} ${await toast()}`);
  const b8 = (await api("GET", `/api/days/${dayB}`)).body?.cycle?.day, d8 = (await api("GET", `/api/days/${dayD}`)).body?.cycle?.day;
  check(`AC-8, for real: day 5 of cycle ${n} is now day 3 of cycle ${n + 1}, and day 7 is day 5`, b8?.number === n + 1 && b8?.day === 3 && d8?.number === n + 1 && d8?.day === 5, q({ b8, d8 }));
  await goto(`/day/${dayB}`);
  check(`…and the screen says Cycle ${n + 1}, day 3`, (await titleLines())[0] === `Cycle ${n + 1}, day 3`, q(await titleLines()));
  await goto(`/day/${dayF}`);
  check("the start: the switch on", await switchOn());
  await flip();
  check("turned off: it will no longer start a cycle", (await switchSays()) === `${ddmmyyyy(dayF)} will no longer start a cycle when you save.`, await switchSays());
  await click("Save entry");
  check("removed alone: Cycle start removed", await home("Cycle start removed"), `${await path()} ${await toast()}`);
  const b8back = (await api("GET", `/api/days/${dayB}`)).body?.cycle?.day;
  check(`…and the day is back to Cycle ${n}, day 5`, b8back?.number === n && b8back?.day === 5, q(b8back));

  // A start saved with an entry, then the entry deleted: the start stays.
  await goto(`/day/${dayB}`);
  await flip();
  check("turned on, on a day with an entry", (await switchSays()) === `Cycle ${n + 1} will start on ${ddmmyyyy(dayB)} when you save.`, await switchSays());
  await click("Save entry");
  check("…saved with the entry: Entry saved", await home("Entry saved"), `${await path()} ${await toast()}`);
  const bStart = (await api("GET", `/api/days/${dayB}`)).body;
  check("the real server holds both: the entry kept, and a start", bStart?.cycle?.is_start === true && bStart?.entry?.bleeding === "bleeding" && bStart?.entry?.temperature?.hundredths === 3640, q(bStart));
  await goto(`/day/${dayB}`);
  await click("Delete entry");
  check("deleting its entry says the start stays", await has(`Delete the entry for ${ddmmyyyy(dayB)}? This can't be undone. Cycle ${n + 1} still starts on this day.`), await bodyText());
  await answer("Delete entry");
  check("…deleted", await home("Entry deleted"), `${await path()} ${await toast()}`);
  const bGone = (await api("GET", `/api/days/${dayB}`)).body;
  check("the real server: no entry, and still a start", bGone?.entry === null && bGone?.cycle?.is_start === true, q(bGone));

  // How long GET takes now, with its six queries in one transaction:
  // measured from the page, after one request to warm the connection.
  const times = await js(`(async () => {
    const token = JSON.parse(localStorage.getItem("madam.auth")).access_token; const t = [];
    for (let i = 0; i < 11; i++) { const s = performance.now();
      const r = await fetch(${q(`/api/days/${dayD}`)}, { cache: "no-store", headers: { Authorization: "Bearer " + token } });
      await r.json(); if (r.status !== 200) return null; t.push(performance.now() - s); }
    return t.slice(1).sort((x, y) => x - y); })()`);
  check("GET answered 200 eleven times in a row", Array.isArray(times));
  if (times) console.log(`      GET /api/days/{date}, 10 times: median ${((times[4] + times[5]) / 2).toFixed(1)} ms, ${times[0].toFixed(1)}–${times[9].toFixed(1)} ms (this image, this database)`);

  // ---- the same real token, straight at the endpoints ----
  const impossible = await api("PUT", `/api/days/${today}`, { entry: { bleeding: "none", disturbances: [], symptoms: [], temperature: { hundredths: 5001, unit: "celsius" }, measured_at: fixed }, confirmed: ["unusual_temperature"] });
  check("AC-17: 50.01 °C is 422 temperature_out_of_range, even confirmed", impossible.status === 422 && impossible.body?.error?.code === "temperature_out_of_range", q(impossible));
  const future = await api("GET", `/api/days/${await deviceDay(3)}`);
  check("a day three days ahead: 422 date_in_future", future.status === 422 && future.body?.error?.code === "date_in_future", q(future));
  const smuggled = await api("PUT", `/api/days/${today}`, { entry: { bleeding: "none", disturbances: [], symptoms: [] }, confirmed: ["no_temperature"], user_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" });
  check("a field the endpoint doesn't read: 400 bad_request", smuggled.status === 400 && smuggled.body?.error?.code === "bad_request", q(smuggled));
  const unchanged = await api("GET", `/api/days/${today}`);
  check("none of that changed today's entry", unchanged.body?.entry?.temperature?.hundredths === 3420, q(unchanged.body));

  // "Log out" is on Settings (Slice 9), the graph's app bar's other link.
  await goto("/settings");
  await waitFor(`document.querySelector("h1")?.textContent === "Settings"`, "Settings");
  await click("Log out");
  check("Log out returns to Log in", await waitFor(`document.querySelector("h1")?.textContent === "Log in"`, "Log in after log out"), await h1());
} catch (error) {
  failed++;
  console.log("STOPPED: " + error.message);
}

const csp = consoleLines.filter((l) => /content security policy|refused to/i.test(l));
check("no Content-Security-Policy violation on any screen", csp.length === 0, csp.join(" | "));
console.log(failed === 0 ? "ALL CHECKS PASSED" : `${failed} CHECK(S) FAILED`);
ws.close(); chrome.kill();
process.exit(failed === 0 ? 0 : 1);
