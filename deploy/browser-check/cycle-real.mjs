// Browser check: Cycle view once, for real (Slice 7, PR 8). The test
// account logs in through the page, answers "I don't know" to the cycle
// question, and its days and cycle starts are saved through the real API
// and the day screen. GET /api/cycles and the pages made from it meet the
// real server here: AC-18 to AC-23 end to end. It also times ten reads of
// GET /api/cycles. cycle.mjs covers every other state with staged answers.
//
// It needs the same test account as onboarding-real.mjs (README.md), and
// an account with no rows at all: where her cycles begin depends on every
// entry and start she has. So `make browser-check` deletes the account's
// rows from the local database once more before it. Run alone after
// another pass, it stops and says so.
//
// Against `make docker-run` with the default DB=local only: the identity
// is madam-dev's, the rows are local. Never against production.
//
//   node cycle-real.mjs <folder for screenshots> [BASE]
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

// ---- Cycle view's own pieces ----
const address = () => js(`location.pathname + location.search`);
const dmy = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const between = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
const title = () => js(`(() => { const b = document.querySelector('button[aria-label="Previous cycle"], button[aria-label="Earlier days"]');
  const p = b?.parentElement.querySelector("p"); return p ? p.innerText.replace(/\\n+/g, " | ") : null; })()`);
const disabled = (label) => js(`document.querySelector('button[aria-label=${q(label)}]')?.disabled ?? "no button"`);
const pressIcon = async (label) => { await js(`document.querySelector('button[aria-label=${q(label)}]').click()`); await sleep(150); };
async function view(name) {
  await js(`[...document.querySelectorAll('[aria-label="Graph view"] label')].find((l) => l.textContent.trim() === ${q(name)}).click()`);
  await sleep(150);
}
const loaded = (from, to) => waitFor(`(() => { const c = [...document.querySelectorAll("[data-column]")]; return c.length === ${between(from, to) + 1} && c[0].dataset.date === "${from}"; })()`, `${from} to ${to}`);
const dayRow = () => js(`[...document.querySelectorAll('[data-row="day"]')].map((e) => e.textContent.trim()).filter(Boolean)`);
const popupText = () => js(`document.querySelector("dialog[open]")?.innerText ?? ""`);
async function tapDay(date) {
  const at = await js(`(() => { const c = document.querySelector('[data-column][data-date="${date}"]'); c.scrollIntoView({ block: "center" });
    const b = c.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * 0.4 }; })()`);
  for (const type of ["mousePressed", "mouseReleased"]) await S("Input.dispatchMouseEvent", { type, x: at.x, y: at.y, button: "left", clickCount: 1 });
  await sleep(200);
}
const theSwitch = `document.querySelector('input[role="switch"]')`;
const entry = (hundredths) => ({ temperature: { hundredths, unit: "celsius" }, measured_at: "07:05", bleeding: "none", disturbances: [], symptoms: [] });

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
    throw new Error("the account has onboarded, so it may hold days: run this through `make browser-check`, which deletes its rows in the local database first");
  }
  const onboarded = await api("POST", "/api/onboarding", { cycle_start_unknown: true, measurement_time: "07:05" });
  check("onboarded through the API, with \"I don't know\"", onboarded.status === 200, q(onboarded));
  const ago = (n) => deviceDay(-n);
  const today = await ago(0);

  // ---- nothing yet ----
  const empty = await api("GET", "/api/cycles");
  check("GET /api/cycles with nothing: no cycle, nothing before", empty.status === 200 && q(empty.body) === q({ before: null, cycles: [], stats: null }), q(empty));
  await goto("/?view=cycle");
  await loaded(today, today);
  check("the page: \"No cycle yet\", today alone", (await title()) === `No cycle yet | ${dmy(today)} to today`, await title());

  // ---- an unknown start, then two cycles ----
  const [d40, d39, d29, d28, d20, d15, d16, d6, d5, d1] = await Promise.all([40, 39, 29, 28, 20, 15, 16, 6, 5, 1].map(ago));
  let saved = 0;
  for (const [date, body] of [
    [d40, { entry: entry(3650) }],
    [d39, { entry: entry(3644) }],
    [d28, { entry: entry(3640), cycle_start: true }],
    [d20, { entry: entry(3646) }],
    [d6, { entry: entry(3668) }],
    [d5, { cycle_start: true }], // a start alone, with no entry
    [d1, { entry: entry(3642) }],
  ]) {
    const r = await api("PUT", `/api/days/${date}`, body);
    if (r.status === 200) saved++; else console.log(`      ${date}: ${q(r)}`);
  }
  check("six entries and two starts saved through the real API", saved === 7, `${saved} of 7`);
  const two = await api("GET", "/api/cycles");
  check("GET /api/cycles: the unknown-start cycle, then 23 days, then the current one", q(two.body) === q({
    before: { kind: "unknown", from: d40, to: d29 },
    cycles: [{ number: 1, start: d28, end: d6, length: 23 }, { number: 2, start: d5, end: null, length: null }],
    // One completed cycle of 23 days; the current one doesn't count yet.
    stats: { count: 1, average_tenths: 230, shortest: 23, longest: 23, latest: 23 },
  }), q(two.body));

  // ---- the page walks through them ----
  await goto("/");
  await waitFor(HOME_GRAPH, "the graph");
  await view("Cycle");
  await loaded(d5, today);
  check("AC-18: Cycle opens the current cycle, from its day 1, on a day with no entry", (await title()) === `Cycle 2 | ${dmy(d5)} to today` && (await dayRow()).join() === "1,2,3,4,5,6", `${await title()} ${q(await dayRow())}`);
  await screen("r-cycle-current");
  await pressIcon("Previous cycle");
  await loaded(d28, d6);
  check("AC-19: ‹ shows cycle 1, from its first day to its last", (await title()) === `Cycle 1 | ${dmy(d28)} to ${dmy(d6)}` && (await address()) === `/?view=cycle&cycle=${d28}`, `${await title()} ${await address()}`);
  await pressIcon("Previous cycle");
  await loaded(d40, d29);
  check("AC-20: then the unknown-start cycle, its days all ?", (await title()) === `Cycle ? (start unknown) | until ${dmy(d29)}` && (await dayRow()).length > 0 && (await dayRow()).every((t) => t === "?"), `${await title()} ${q(await dayRow())}`);
  check("…where ‹ is off", (await disabled("Previous cycle")) === true);

  // ---- the popup steps out of a cycle (AC-22) ----
  await goto("/?view=cycle");
  await loaded(d5, today);
  await tapDay(d5);
  await js(`document.querySelector('dialog button[aria-label="Previous day"]').click()`);
  await loaded(d28, d6);
  check("AC-22: ‹ from day 1 goes to cycle 1's last day, with the server's numbers", (await popupText()).includes("Cycle 1, day 23") && (await popupText()).includes("36.68") && (await title()).startsWith("Cycle 1 |"), `${await popupText()} ${await title()}`);
  await click("Close");
  check("…and Close stays there", (await address()) === `/?view=cycle&cycle=${d28}`, await address());

  // ---- a start marked on the day screen splits the cycle (AC-23, AC-8) ----
  await tapDay(d15);
  await waitFor(`document.querySelector("dialog[open]")`, "the popup");
  const opened = new URL(BASE + (await address())).searchParams.get("day");
  // 23 columns are narrower than 17px, so an empty day opens the nearest
  // reading within two columns; there is none, so it opens itself.
  check("a day with no entry opens itself", opened === d15, String(opened));
  await click("Add entry");
  await waitFor(`location.pathname === "/day/${d15}" && ${theSwitch}`, "the day screen");
  await js(`${theSwitch}.click()`);
  await sleep(150);
  await click("Save entry");
  await waitFor(`location.pathname === "/" && document.querySelector("dialog[open]")`, "the graph again");
  await loaded(d15, d6);
  check("AC-23: back on the cycle that day is in now, popup open on it", (await title()) === `Cycle 2 | ${dmy(d15)} to ${dmy(d6)}` && (await address()) === `/?view=cycle&cycle=${d15}&day=${d15}` && (await popupText()).includes("Cycle 2 starts on this day."), `${await title()} ${await address()}`);
  const three = await api("GET", "/api/cycles");
  check("AC-8: the cycles are 13, 10 and the current one, renumbered", q(three.body.cycles.map((c) => [c.number, c.start, c.end, c.length])) === q([[1, d28, d16, 13], [2, d15, d6, 10], [3, d5, null, null]]), q(three.body));
  await click("Close");
  const undone = await api("PUT", `/api/days/${d15}`, { cycle_start: false });
  await js(`document.dispatchEvent(new Event("visibilitychange"))`);
  await loaded(d28, d6);
  check("the start taken back, and the tab back in view: cycle 1 again", undone.status === 200 && (await title()).startsWith("Cycle 1 |") && (await address()) === `/?view=cycle&cycle=${d28}`, `${await title()} ${await address()}`);

  // ---- a cycle over 90 days (AC-21) ----
  const d140 = await ago(140);
  const long = await api("PUT", `/api/days/${d140}`, { cycle_start: true });
  const off = await api("PUT", `/api/days/${d28}`, { cycle_start: false });
  const cycles = await api("GET", "/api/cycles");
  check("a start before her first entry: no stretch before it, and a cycle of 135 days", long.status === 200 && off.status === 200 && cycles.body.before === null && cycles.body.cycles[0].length === 135, q(cycles.body));
  await goto("/?view=cycle");
  await loaded(d5, today);
  await pressIcon("Previous cycle");
  const [d95, d96] = await Promise.all([95, 96].map(ago));
  await loaded(d95, d6);
  check("AC-21: its last 90 days first", (await title()) === `Cycle 1, days 46 to 135 | ${dmy(d95)} to ${dmy(d6)}`, await title());
  await screen("r-cycle-part");
  await pressIcon("Previous cycle");
  await loaded(d140, d96);
  check("…then the days before them, and ‹ stops at the start", (await title()) === `Cycle 1, days 1 to 45 | ${dmy(d140)} to ${dmy(d96)}` && (await disabled("Previous cycle")) === true, await title());

  // ---- the endpoint itself ----
  const noToken = await js(`fetch("/api/cycles", { cache: "no-store" }).then((r) => r.status)`);
  check("without a token: 401", noToken === 401, String(noToken));
  const times = await js(`(async () => {
    const token = JSON.parse(localStorage.getItem("madam.auth")).access_token; const t = [];
    for (let i = 0; i < 11; i++) { const s = performance.now();
      const r = await fetch("/api/cycles", { cache: "no-store", headers: { Authorization: "Bearer " + token } });
      await r.json(); if (r.status !== 200) return null; t.push(performance.now() - s); }
    return t.slice(1).sort((x, y) => x - y); })()`);
  check("answered 200 eleven times in a row", Array.isArray(times));
  if (times) console.log(`      GET /api/cycles, 10 times: median ${((times[4] + times[5]) / 2).toFixed(1)} ms, ${times[0].toFixed(1)}–${times[9].toFixed(1)} ms (this image, this database)`);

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
