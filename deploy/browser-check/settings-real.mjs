// Browser check: Settings once, for real (Slice 9, PR 13). The test
// account logs in through the page and onboards at 07:00 through the API;
// two readings are saved through the API, and every change of time and
// unit is made on the Settings screen against the real server.
//
// AC-9: after a change with last day 31 March to 06:30, 15 March is still
// adjusted against 07:00 and 2 April against 06:30, by the server and on
// the day screen. AC-27: the form and the server refuse the same time, a
// day before the time in effect and the future; a last day of 1 April
// leaves 06:30 on that day only; only the latest change can be undone,
// and undoing it gives its days back. AC-28: in °F a reading typed as
// 97.91 shows back as 97.91 °F on the day screen, the graph and the
// popup, and back in °C as 36.62 °C. settings.mjs covers every other
// state with staged answers.
//
// The app can't remove a time change, so it needs an account with no
// rows: `make browser-check` deletes the account's rows a fourth time
// before it. Run alone after another pass, it stops and says so.
//
// Against `make docker-run` with the default DB=local only: the identity
// is madam-dev's, the rows are local. Never against production.
//
//   node settings-real.mjs <folder for screenshots> [BASE]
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
const HOME_GRAPH = `Boolean(document.querySelector('[role="radiogroup"][aria-label="Graph view"]'))`;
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
// Only what a phone's screen shows at this moment, not the whole page.
async function screen(name) {
  const { data } = await S("Page.captureScreenshot", { format: "png" });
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

// ---- the screens' own pieces ----
const address = () => js(`location.pathname + location.search`);
const dmy = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const longDate = (iso) => `${WEEKDAYS[new Date(iso + "T00:00:00Z").getUTCDay()]} ${dmy(iso)}`;
const onSettings = `document.querySelector("h1")?.textContent === "Settings" && document.body.innerText.includes("Measurement time")`;
// What the measurement-time group shows, one line per element.
const timeGroup = () => js(`document.querySelector('section[aria-labelledby="settings-time"]')?.innerText.replace(/\\n+/g, " | ") ?? "(no group)"`);
const toast = () => js(`document.querySelector('[role="status"]')?.textContent ?? null`);
const buttonCount = (text) => js(`[...document.querySelectorAll("button")].filter((b) => b.textContent.trim() === ${q(text)}).length`);
async function openSettings() {
  await goto("/settings");
  return waitFor(onSettings, "the Settings screen");
}
async function chooseUnit(label) {
  await js(`(() => { const l = [...document.querySelectorAll('[aria-label="Temperature unit"] label')].find((l) => l.textContent === ${q(label)});
    if (!l) throw new Error("no unit " + ${q(label)}); l.click(); })()`);
  await sleep(150);
}
const unitChecked = () => js(`[...document.querySelectorAll('[aria-label="Temperature unit"] input')].find((i) => i.checked)?.closest("label").textContent ?? null`);
const unitSettled = (label) => waitFor(`[...document.querySelectorAll('[aria-label="Temperature unit"] input')].every((i) => !i.disabled)
  && [...document.querySelectorAll('[aria-label="Temperature unit"] input')].find((i) => i.checked)?.closest("label").textContent === ${q(label)}`, `the unit saved as ${label}`);
// The day screen: its temperature box, and the line under it that says
// what the reading counts as (dayText.liveLine).
const temperatureInput = `document.querySelector('input[inputmode="decimal"]')`;
const tempBoxText = () => js(`${temperatureInput}?.closest("label")?.innerText ?? ${temperatureInput}?.parentElement?.parentElement?.innerText ?? "(no box)"`);
const liveLine = () => js(`document.getElementById(${temperatureInput}?.getAttribute("aria-describedby")?.split(" ")[0] ?? "")?.textContent ?? "(no line)"`);
async function openDay(date, temperature) {
  await goto(`/day/${date}`);
  return waitFor(`location.pathname === "/day/${date}" && ${temperatureInput}?.value === ${q(temperature)}`, `the day ${date} with ${temperature}`);
}
// The graph: a column's own words, and the popup a tap opens.
const columnLabel = (date) => js(`document.querySelector('[data-column][data-date="${date}"]')?.getAttribute("aria-label") ?? null`);
const popupValue = () => js(`document.querySelector("dialog[open] [data-popup-value]")?.textContent ?? null`);
async function tapDay(date) {
  const at = await js(`(() => { const c = document.querySelector('[data-column][data-date="${date}"]'); c.scrollIntoView({ block: "center" });
    const b = c.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * 0.4 }; })()`);
  for (const type of ["mousePressed", "mouseReleased"]) await S("Input.dispatchMouseEvent", { type, x: at.x, y: at.y, button: "left", clickCount: 1 });
  await sleep(200);
}
const entry = (hundredths, measured_at) => ({ temperature: { hundredths, unit: "celsius" }, measured_at, bleeding: "none", disturbances: [], symptoms: [] });
// What the real server says about a day: its usual time and its reading
// as the graph plots it. Only the range answers with the adjusted value;
// GET /api/days/{date} gives the entry as she typed it.
async function serverDay(date) {
  const r = await api("GET", `/api/days?from=${date}&to=${date}`);
  const day = r.body?.days?.[0];
  return { status: r.status, fixed: day?.fixed_time, reading: day?.entry?.reading ?? null };
}
const two = (hundredths) => (hundredths / 100).toFixed(2);
const periodCount = async () => (await api("GET", "/api/measurement-times")).body?.periods?.length ?? -1;

// AC-9's and AC-27's dates, as the spec gives them. They are in the past
// every year from 2026 on, so the pass never meets "after today".
const MAR15 = "2026-03-15", MAR31 = "2026-03-31", APR1 = "2026-04-01", APR2 = "2026-04-02";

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
  if ((await h1()) !== "Set up your chart") {
    throw new Error("the account has onboarded, so it may hold time changes: run this through `make browser-check`, which deletes its rows in the local database first");
  }
  const onboarded = await api("POST", "/api/onboarding", { cycle_start_unknown: true, measurement_time: "07:00" });
  check("onboarded through the API at 07:00", onboarded.status === 200, q(onboarded));
  const a = await api("PUT", `/api/days/${MAR15}`, { entry: entry(3660, "07:45") });
  const b = await api("PUT", `/api/days/${APR2}`, { entry: entry(3660, "07:00") });
  check("15 March at 07:45 and 2 April at 07:00, 36.60 each, saved through the API", a.status === 200 && b.status === 200, q([a.status, b.status, a.body?.error, b.body?.error]));
  const apr2Before = await serverDay(APR2);
  check("before any change, 2 April is at the usual time: not adjusted", apr2Before.fixed === "07:00" && apr2Before.reading?.adjusted === false && apr2Before.reading?.value === 3660, q(apr2Before));
  const TODAY = await deviceDay(0);

  // ---- AC-9: a change to 06:30, last day 31 March, through the screen ----
  await goto("/");
  await waitFor(HOME_GRAPH, "the graph");
  await click("Settings");
  check("the graph's Settings opens the screen, with onboarding's 07:00",
    (await waitFor(onSettings, "the Settings screen")) && (await timeGroup()).startsWith("Measurement time | 07:00 | Readings taken earlier or later are adjusted to this time. | Change measurement time"), await timeGroup());
  await click("Change measurement time");
  await pick("time", "06:30");
  await pick("date", MAR31);
  check("the sentence: from Wednesday 01/04/2026, 06:30", await has(`From ${longDate(APR1)}, readings are adjusted to 06:30.`), await bodyText());
  await click("Save change");
  await waitFor(`document.querySelector('[role="status"]')?.textContent === "Measurement time changed"`, "the toast");
  check("saved: the toast, and the history the real server sent back",
    (await toast()) === "Measurement time changed" && (await timeGroup()) === `Measurement time | 06:30 | Since ${longDate(APR1)}. Readings taken earlier or later are adjusted to this time. | Undo this change | Earlier | 07:00, until ${dmy(MAR31)} | Change measurement time`,
    await timeGroup());
  await screen("r-settings-history");
  const mar15 = await serverDay(MAR15), apr2 = await serverDay(APR2);
  check("AC-9: the server adjusts 15 March against 07:00: 45 min late", mar15.fixed === "07:00" && mar15.reading?.adjusted === true && mar15.reading?.timing === "late" && mar15.reading?.minutes_off === 45 && mar15.reading?.value < 3660, q(mar15));
  check("…and 2 April against 06:30: 30 min late, so now adjusted", apr2.fixed === "06:30" && apr2.reading?.adjusted === true && apr2.reading?.timing === "late" && apr2.reading?.minutes_off === 30 && apr2.reading?.value < 3660, q(apr2));
  await openDay(MAR15, "36.60");
  check("AC-9 on the day screen: 15 March counts as the server's value, from 07:00",
    (await liveLine()) === `Measured 45 min late, so it counts as ${two(mar15.reading.value)} °C. That's an estimate.`, await liveLine());
  await openDay(APR2, "36.60");
  check("…and 2 April from 06:30", (await liveLine()) === `Measured 30 min late, so it counts as ${two(apr2.reading.value)} °C. That's an estimate.`, await liveLine());

  // ---- AC-27: what the form and the server refuse ----
  await openSettings();
  await click("Change measurement time");
  check("the form's date box is labelled with the time in effect", await has("Last day of 06:30"), await bodyText());
  await pick("time", "06:30");
  check("the form refuses the same time", await has("That's already your measurement time."), await bodyText());
  await pick("date", MAR31);
  check("…and 31 March, a day before 06:30 began", await has(`Pick a date from ${dmy(APR1)} to ${dmy(TODAY)}.`), await bodyText());
  await click("Cancel");
  const periodsBefore = await periodCount();
  const inTwoDays = await deviceDay(2);
  const sameTime = await api("POST", "/api/measurement-times", { last_date: "2026-05-01", time: "06:30" });
  const tooEarly = await api("POST", "/api/measurement-times", { last_date: MAR31, time: "07:00" });
  const future = await api("POST", "/api/measurement-times", { last_date: inTwoDays, time: "07:00" });
  check("the real server refuses the same time: 409 same_time", sameTime.status === 409 && sameTime.body?.error?.code === "same_time", q(sameTime));
  check("…31 March: 409 before_current_period", tooEarly.status === 409 && tooEarly.body?.error?.code === "before_current_period", q(tooEarly));
  check("…and a day that hasn't begun anywhere: 422 date_in_future", future.status === 422 && future.body?.error?.code === "date_in_future", q(future));
  check("…and still holds two periods", periodsBefore === 2 && (await periodCount()) === 2, String(periodsBefore));

  // ---- AC-27: a last day of 1 April leaves 06:30 on that day only ----
  await openSettings();
  await click("Change measurement time");
  await pick("time", "06:45");
  await pick("date", APR1);
  await click("Save change");
  await waitFor(`document.body.innerText.includes("Since ${longDate(APR2)}")`, "the second change");
  check("a last day of 1 April: 06:45 from 2 April, and 06:30 for 1 April alone",
    (await timeGroup()) === `Measurement time | 06:45 | Since ${longDate(APR2)}. Readings taken earlier or later are adjusted to this time. | Undo this change | Earlier | 06:30, ${dmy(APR1)} to ${dmy(APR1)} | 07:00, until ${dmy(MAR31)} | Change measurement time`,
    await timeGroup());
  const [d31, d1, d2] = [await serverDay(MAR31), await serverDay(APR1), await serverDay(APR2)];
  check("…as the server reads the days: 07:00, 06:30, 06:45", d31.fixed === "07:00" && d1.fixed === "06:30" && d2.fixed === "06:45", q([d31.fixed, d1.fixed, d2.fixed]));

  // ---- AC-27: only the latest change can be undone ----
  check("one Undo, for the latest change only", (await buttonCount("Undo this change")) === 1);
  const earlier = await api("DELETE", `/api/measurement-times/${APR1}`);
  check("the real server refuses to undo the earlier one: 409 not_latest, nothing removed", earlier.status === 409 && earlier.body?.error?.code === "not_latest" && (await periodCount()) === 3, q(earlier));
  await click("Undo this change");
  check("Undo asks what comes back", await has(`Undo the change to 06:45? From ${dmy(APR2)}, readings are adjusted to 06:30 again.`), await bodyText());
  await click("Undo it");
  await waitFor(`document.querySelector('[role="status"]')?.textContent === "Change undone"`, "the undo toast");
  check("undone: the toast, and 06:30 since 1 April again",
    (await toast()) === "Change undone" && (await timeGroup()).startsWith(`Measurement time | 06:30 | Since ${longDate(APR1)}.`), await timeGroup());
  const back = await serverDay(APR2);
  check("…2 April is adjusted against 06:30 again", back.fixed === "06:30" && back.reading?.minutes_off === 30 && back.reading?.value === apr2.reading.value, q(back));

  // ---- AC-28: °F ----
  const yesterday = await deviceDay(-1);
  await openSettings();
  await chooseUnit("°F");
  check("°F tapped: saved on the real server", (await unitSettled("°F")) && (await api("GET", "/api/me")).body?.temperature_unit === "fahrenheit", String(await unitChecked()));
  await goto(`/day/${yesterday}`);
  await waitFor(`Boolean(${temperatureInput})`, "yesterday's day screen");
  check("the day screen's box says °F", (await tempBoxText()).includes("°F"), await tempBoxText());
  await type("Temperature", "97.91");
  await click("Save entry");
  check("97.91 °F saved, back on the graph", await waitFor(`location.pathname === "/" && ${HOME_GRAPH}`, "the graph after saving"), await bodyText());
  check("AC-28: the graph's column says 97.91 °F", await waitFor(`document.querySelector('[data-column][data-date="${yesterday}"]')?.getAttribute("aria-label") === "${dmy(yesterday)}: 97.91 °F"`, "the °F column"), await columnLabel(yesterday));
  await tapDay(yesterday);
  await waitFor(`document.querySelector("dialog[open]")`, "the popup");
  check("…the popup says 97.91°F", (await popupValue()) === "97.91°F", `${await popupValue()} ${await address()}`);
  await screen("r-settings-fahrenheit-popup");
  await openDay(yesterday, "97.91");
  check("…and the day screen reads back 97.91 °F (F1)", (await js(`${temperatureInput}.value`)) === "97.91" && (await tempBoxText()).includes("°F"), await tempBoxText());

  // ---- AC-28: back in °C, the same reading ----
  await openSettings();
  await chooseUnit("°C");
  check("°C tapped: saved on the real server", (await unitSettled("°C")) && (await api("GET", "/api/me")).body?.temperature_unit === "celsius", String(await unitChecked()));
  await goto("/");
  await waitFor(HOME_GRAPH, "the graph");
  check("back in °C: the column says 36.62 °C", await waitFor(`document.querySelector('[data-column][data-date="${yesterday}"]')?.getAttribute("aria-label") === "${dmy(yesterday)}: 36.62 °C"`, "the °C column"), await columnLabel(yesterday));
  await tapDay(yesterday);
  await waitFor(`document.querySelector("dialog[open]")`, "the popup");
  check("…the popup says 36.62°C", (await popupValue()) === "36.62°C", String(await popupValue()));
  await openDay(yesterday, "36.62");
  check("…and the day screen 36.62 °C", (await tempBoxText()).includes("°C"), await tempBoxText());

  await openSettings();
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
