// Browser check: the Settings screen (Slice 9), as a person on a phone would
// use it (docs/design-brief.md §6.5). See README.md in this folder. The
// browser setup is stats.mjs's.
//
// Nothing here reaches our API's data: a staged server answers GET, PATCH
// and DELETE /api/me and the measurement-time routes, keeping her rows as
// the real one does. That the page and the server agree is settings-real.mjs
// (Slice 9's PR 13).
//
//   node settings.mjs <folder for screenshots> [BASE]
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BASE = process.argv[3] ?? "http://localhost:8080";
// A page of the app's origin that runs none of its code: an unknown /api/
// path, which the router answers with a JSON 404 (router_test.go and the
// smoke test keep it so). The made-up session goes into its localStorage
// before the app first starts (README.md, "Staged, and real").
const DOORWAY = "/api/not-a-route";
const OUT = process.argv[2];
const PORT = 9333;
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
async function waitFor(expression, what, ms = 12000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await js(`Boolean(${expression})`)) return true;
    await sleep(100);
  }
  console.log(`   (timed out waiting for: ${what})`);
  return false;
}
const settled = `document.querySelector("h1") && !document.body.innerText.includes("Loading…")`;
const settle = (what) => waitFor(settled, what);
async function goto(path) {
  await S("Page.navigate", { url: BASE + path });
  await sleep(150);
  await settle(`page ${path}`);
}
const q = JSON.stringify;
// The home screen's surest sign: its Dates/Cycle toggle.
const HOME_GRAPH = `Boolean(document.querySelector('[role="radiogroup"][aria-label="Graph view"]'))`;
// A tap on a button moves the focus to it, and a script's click() doesn't:
// so this focuses it first, or a check that the page moved the focus
// somewhere would pass because the focus never left.
async function click(text) {
  await js(`(() => { const b = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === ${q(text)});
    if (!b) throw new Error("no button " + ${q(text)}); b.focus(); b.click(); })()`);
  await sleep(150);
}
const hasButton = (text) => js(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === ${q(text)})`);
const bodyText = () => js(`document.body.innerText`);
const path = () => js(`location.pathname`);
const has = async (s) => (await bodyText()).includes(s);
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

// ---- the staged server ----
const ID = "00000000-0000-4000-8000-000000000000";
let me = { id: ID, temperature_unit: "celsius", onboarded_at: "2026-11-01T07:00:00Z" };
const apiError = (code, field) => ({ error: { code, ...(field ? { field } : {}), message: "a message for developers, never shown" } });
const addDays = (iso, n) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dmy = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const longDate = (iso) => `${WEEKDAYS[new Date(iso + "T00:00:00Z").getUTCDay()]} ${dmy(iso)}`;
// Her rows, as measurement_time_periods holds them: a first day (null for
// onboarding's, -infinity) and a time. The periods are worked out from them.
let rows = [{ from: null, time: "07:00" }];
const periods = () => rows.map((r, i) => ({ from: r.from, to: i + 1 < rows.length ? addDays(rows[i + 1].from, -1) : null, time: r.time }));
// A whole reply in place of what the server would answer, once.
let patchReply = null, timesReply = null, postReply = null, deleteReply = null, deleteMeReply = null;
// Supabase's /logout goes to madam-dev as it is, unless this says "offline" (once).
let logoutReply = null;
let patchDelay = 0;
const sent = []; // every request: { method, path, body }
const sentOf = (method, path) => sent.filter((r) => r.method === method && r.path === path);
// The graph's own reads, enough for the home screen to show.
const emptyRangeDay = (date) => ({ date, fixed_time: "07:00", unit: me.temperature_unit, cycle: { kind: "outside" }, is_start: false, entry: null });
const emptyDay = (date) => ({ date, fixed_time: "07:00", unit: me.temperature_unit, entry: null, cycle: { day: { kind: "outside" }, is_start: false, start_number: 1, suggest_if_bleeding: false } });

ws.addEventListener("message", (m) => {
  const msg = JSON.parse(m.data);
  if (msg.method !== "Fetch.requestPaused") return;
  const { requestId, request } = msg.params;
  const url = new URL(request.url);
  const body = request.postData ? JSON.parse(request.postData) : undefined;
  sent.push({ method: request.method, path: url.pathname, body });
  let reply;
  if (url.pathname.endsWith("/auth/v1/logout")) {
    if (logoutReply !== "offline") return void S("Fetch.continueRequest", { requestId });
    logoutReply = null;
    reply = "offline";
  } else if (url.pathname === "/api/me" && request.method === "PATCH") {
    if (patchReply) { reply = patchReply; patchReply = null; }
    else { me = { ...me, temperature_unit: body.temperature_unit }; reply = { status: 200, delay: patchDelay, body: me }; }
  } else if (url.pathname === "/api/me" && request.method === "DELETE") {
    if (deleteMeReply) { reply = deleteMeReply; deleteMeReply = null; } else reply = { status: 204, body: null };
  } else if (url.pathname === "/api/me") {
    reply = { status: 200, body: me };
  } else if (url.pathname === "/api/measurement-times" && request.method === "GET") {
    if (timesReply) { reply = timesReply; timesReply = null; } else reply = { status: 200, body: { periods: periods() } };
  } else if (url.pathname === "/api/measurement-times") {
    if (postReply) { reply = postReply; postReply = null; }
    else { rows.push({ from: addDays(body.last_date, 1), time: body.time }); reply = { status: 201, body: { periods: periods() } }; }
  } else if (url.pathname.startsWith("/api/measurement-times/")) {
    if (deleteReply) { reply = deleteReply; deleteReply = null; }
    else { rows.pop(); reply = { status: 200, body: { periods: periods() } }; }
  } else if (url.pathname === "/api/days") {
    const from = url.searchParams.get("from"), to = url.searchParams.get("to");
    const days = [];
    for (let d = from; d <= to; d = addDays(d, 1)) days.push(emptyRangeDay(d));
    reply = { status: 200, body: { from, to, unit: me.temperature_unit, first_entry: null, days } };
  } else {
    reply = { status: 200, body: emptyDay(url.pathname.split("/")[3]) };
  }
  if (reply === "offline") return void S("Fetch.failRequest", { requestId, errorReason: "InternetDisconnected" });
  setTimeout(() => void S("Fetch.fulfillRequest", { requestId, responseCode: reply.status,
    responseHeaders: [{ name: "Content-Type", value: "application/json" }, { name: "Cache-Control", value: "no-store" }],
    body: Buffer.from(reply.body === null ? "" : JSON.stringify(reply.body)).toString("base64") }), reply.delay ?? 0);
});
await S("Fetch.enable", { patterns: [{ urlPattern: "*/api/me" }, { urlPattern: "*/api/days*" }, { urlPattern: "*/api/measurement-times*" }, { urlPattern: "*/auth/v1/logout*" }] });

const fakeSession = { access_token: "eyJhbGciOiJFUzI1NiIsImtpZCI6IngifQ.eyJzdWIiOiJ4In0.AAAA", refresh_token: "made-up", token_type: "bearer",
  expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: ID, aud: "authenticated", email: "someone@example.com", app_metadata: {}, user_metadata: {}, created_at: "2026-11-12T00:00:00Z" } };
const deviceDay = (offset) => js(`(() => { const d = new Date(); d.setDate(d.getDate() + ${offset});
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); })()`);

// ---- the screen's own helpers ----
const h1 = () => js(`document.querySelector("h1")?.textContent ?? ""`);
const onSettings = `document.querySelector("h1")?.textContent === "Settings" && document.body.innerText.includes("Measurement time")`;
// What the measurement-time group shows, one line per element.
const timeGroup = () => js(`document.querySelector('section[aria-labelledby="settings-time"]')?.innerText.replace(/\\n+/g, " | ") ?? "(no group)"`);
const unitChecked = () => js(`[...document.querySelectorAll('[aria-label="Temperature unit"] input')].find((i) => i.checked)?.closest("label").textContent ?? null`);
const unitDisabled = () => js(`[...document.querySelectorAll('[aria-label="Temperature unit"] input')].every((i) => i.disabled)`);
async function chooseUnit(label) {
  await js(`(() => { const l = [...document.querySelectorAll('[aria-label="Temperature unit"] label')].find((l) => l.textContent === ${q(label)}); l.click(); })()`);
  await sleep(100);
}
// A pick in a native picker, which can't be opened headless: the input's
// value is set the way the browser sets it, and the page is told.
async function pick(type, value) {
  await js(`(() => { const i = document.querySelector('input[type="${type}"]');
    if (!i) throw new Error("no ${type} input on the screen");
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, ${q(value)});
    i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); })()`);
  await sleep(150);
}
// The question's answers as she sees them: which is pink (the accent
// fill) and which is red (the danger colour), measured against elements
// drawn with those two classes.
const answerLooks = () => js(`(() => {
  const probe = (cls, prop) => { const d = document.createElement("div"); d.className = cls; document.body.append(d);
    const v = getComputedStyle(d)[prop]; d.remove(); return v; };
  const pink = probe("bg-accent", "backgroundColor"), red = probe("text-danger", "color");
  return [...document.querySelectorAll('[role="group"] button')].map((b) => { const s = getComputedStyle(b);
    return b.textContent.trim() + (s.backgroundColor === pink ? " pink" : "") + (s.color === red ? " red" : ""); }).join(", ");
})()`);
const toast = () => js(`document.querySelector('[role="status"]')?.textContent ?? null`);
const focused = () => js(`document.activeElement?.textContent ?? ""`);
const wide = () => js(`document.documentElement.scrollWidth`);
async function openSettings() {
  await goto("/settings");
  await waitFor(onSettings, "the Settings screen");
}

try {
  await goto(DOORWAY);
  await js(`localStorage.setItem("madam.auth", ${q(JSON.stringify(fakeSession))})`);
  const TODAY = await deviceDay(0);

  // ---- from the graph ----
  await goto("/?days=30");
  await waitFor(HOME_GRAPH, "the graph");
  check("the graph's app bar has Cycles, then Settings",
    (await js(`[...document.querySelectorAll('nav[aria-label="Main"] button')].map((b) => b.textContent).join()`)) === "Cycles,Settings");
  await click("Settings");
  await waitFor(onSettings, "the Settings screen");
  check("Settings opens /settings", (await path()) === "/settings" && (await h1()) === "Settings", `${await path()} ${await h1()}`);
  check("…with no links in its app bar, and ‹ Graph", (await js(`document.querySelector('nav[aria-label="Main"]') === null`)) && (await hasButton("Graph")));

  // ---- only onboarding's time ----
  check("the time in effect, large", (await timeGroup()).startsWith("Measurement time | 07:00 | Readings taken earlier or later are adjusted to this time."), await timeGroup());
  check("…no undo and no Earlier with one period", !(await has("Undo this change")) && !(await has("Earlier")));
  check("…and Change measurement time", await hasButton("Change measurement time"));
  check("°C is chosen", (await unitChecked()) === "°C", String(await unitChecked()));
  // The segmented control (until Slice 10 checked on /design's gallery).
  const UNIT = `document.querySelector('[role="radiogroup"][aria-label="Temperature unit"]')`;
  const hug = await js(`[${UNIT}.getBoundingClientRect().width, ${UNIT}.parentElement.getBoundingClientRect().width]`);
  check("the unit's segmented control hugs its segments", hug[0] < hug[1] * 0.6, `track ${hug[0]}px in a ${hug[1]}px row`);
  check("…and a tap 3px above a segment still hits it", await js(`(() => { const l = [...${UNIT}.querySelectorAll("label")].find((l) => l.textContent === "°F");
    l.scrollIntoView({ block: "center" }); const r = l.getBoundingClientRect();
    return document.elementFromPoint(r.left + r.width / 2, r.top - 3)?.closest("label") === l; })()`));
  check("Account: Signed in as her address, and Log out", (await js(`document.querySelector('section[aria-labelledby="settings-account"]').innerText.split(/\\n+/).join("|")`)) === "Account|Signed in as|someone@example.com|Log out|Delete account|Deleting your account erases every entry and cycle. It can't be undone." && (await hasButton("Log out")), await bodyText());
  await screen("p-settings");

  // ---- the unit, saved on tap ----
  patchDelay = 600;
  await chooseUnit("°F");
  check("°F: sent at once", sentOf("PATCH", "/api/me").at(-1)?.body?.temperature_unit === "fahrenheit", q(sentOf("PATCH", "/api/me")));
  check("…and it can't be tapped again while it saves", await unitDisabled());
  await sleep(900);
  check("…then °F is chosen, and it can be tapped again", (await unitChecked()) === "°F" && !(await unitDisabled()), String(await unitChecked()));
  patchDelay = 0;
  patchReply = "offline";
  await chooseUnit("°C");
  await waitFor(`document.body.innerText.includes("Can't reach the server")`, "the unit's failure");
  check("a failed save goes back to the unit she had, and says why", (await unitChecked()) === "°F" && (await has("Can't reach the server. Check your connection and try again.")), `${await unitChecked()} ${await bodyText()}`);
  await screen("p-settings-unit-failed");
  await chooseUnit("°C");
  check("…and the next tap saves, and clears it", (await unitChecked()) === "°C" && !(await has("Can't reach the server")), String(await unitChecked()));

  // ---- the form ----
  await click("Change measurement time");
  check("the form: New time and Last day of 07:00, both empty",
    (await has("New time")) && (await has("Last day of 07:00")) && (await js(`document.querySelector('input[type="time"]').value`)) === "" && (await js(`document.querySelector('input[type="date"]').value`)) === "");
  const before = sent.length;
  await click("Save change");
  check("Save with nothing chosen: both are asked for, nothing is sent", (await has("Pick a time.")) && (await has("Pick a date.")) && sent.length === before, await bodyText());
  // The time box (until Slice 10 checked on /design's gallery): its own
  // 24-hour text, with the native input invisible on top.
  const timeBoxText = () => js(`document.querySelector('input[type="time"]').closest("label").innerText`);
  check("an empty time box says hh:mm, with its error under it", (await timeBoxText()).includes("hh:mm") && (await has("Pick a time.")), await timeBoxText());
  check("a tap on the time box lands on the native input", await js(`(() => { const i = document.querySelector('input[type="time"]'); i.scrollIntoView({ block: "center" });
    const r = i.closest("label").getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === i; })()`));
  await pick("time", "18:45");
  check("picking a time shows it as 24-hour text", (await timeBoxText()).includes("18:45"), await timeBoxText());
  check("…and the error goes once a time is picked", !(await has("Pick a time.")), await bodyText());
  await pick("time", "07:00");
  check("the same time is refused under the time box", await has("That's already your measurement time."), await bodyText());
  await pick("time", "");
  check("clearing the time empties the box", (await timeBoxText()).includes("hh:mm"), await timeBoxText());
  await pick("date", addDays(TODAY, 1));
  check("a date after today is refused by the date box", await has(`Pick a date from 01/01/2000 to ${dmy(TODAY)}.`), await bodyText());
  const LAST = addDays(TODAY, -40);
  await pick("time", "07:15");
  await pick("date", LAST);
  const sentence = `From ${longDate(addDays(LAST, 1))}, readings are adjusted to 07:15.`;
  check("with both chosen, the sentence says what saving does", await has(sentence), await bodyText());
  await screen("p-settings-form");
  await click("Save change");
  await waitFor(`document.querySelector('[role="status"]')?.textContent === "Measurement time changed"`, "the toast");
  check("saved: the body is the last day and the time", q(sentOf("POST", "/api/measurement-times").at(-1)?.body) === q({ last_date: LAST, time: "07:15" }), q(sentOf("POST", "/api/measurement-times")));
  check("…the toast says so, and the form is closed", (await toast()) === "Measurement time changed" && !(await has("New time")));
  check("…the history: 07:15 since that day, and Earlier 07:00",
    (await timeGroup()) === `Measurement time | 07:15 | Since ${longDate(addDays(LAST, 1))}. Readings taken earlier or later are adjusted to this time. | Undo this change | Earlier | 07:00, until ${dmy(LAST)} | Change measurement time`,
    await timeGroup());
  await screen("p-settings-history");

  // ---- what the server refuses ----
  await click("Change measurement time");
  check("Change again: the date box's label follows the time in effect", await has("Last day of 07:15"), await bodyText());
  await pick("date", addDays(LAST, -3));
  check("…and refuses a day before the current period's start", await has(`Pick a date from ${dmy(addDays(LAST, 1))} to ${dmy(TODAY)}.`), await bodyText());
  await pick("time", "06:30");
  await pick("date", addDays(LAST, 5));
  const reads = sentOf("GET", "/api/measurement-times").length;
  postReply = { status: 409, body: apiError("before_current_period", "last_date") };
  await click("Save change");
  await waitFor(`document.body.innerText.includes("or a later date.")`, "the refusal");
  check("another device's change: said under the date, and the history read again",
    (await has(`Pick ${dmy(addDays(LAST, 1))} or a later date.`)) && sentOf("GET", "/api/measurement-times").length === reads + 1, await bodyText());
  postReply = "offline";
  await click("Save change");
  await waitFor(`document.body.innerText.includes("Can't reach the server")`, "the offline refusal");
  check("no connection: said in the form, which stays open", (await has("Can't reach the server. Check your connection and try again.")) && (await has("New time")), await bodyText());
  await click("Cancel");
  check("Cancel closes the form, and the time is still 07:15", !(await has("New time")) && (await timeGroup()).startsWith("Measurement time | 07:15"), await timeGroup());

  // ---- undo ----
  await click("Undo this change");
  check("Undo asks in place", await has(`Undo the change to 07:15? From ${dmy(addDays(LAST, 1))}, readings are adjusted to 07:00 again.`), await bodyText());
  check("…with Keep it focused", (await focused()) === "Keep it", await focused());
  await screen("p-settings-undo");
  await click("Keep it");
  check("Keep it changes nothing", !(await has("Undo the change to")) && sentOf("DELETE", `/api/measurement-times/${addDays(LAST, 1)}`).length === 0);
  await click("Undo this change");
  await click("Undo it");
  await waitFor(`document.querySelector('[role="status"]')?.textContent === "Change undone"`, "the toast");
  check("Undo it: DELETE of the change's first day, and the toast", sentOf("DELETE", `/api/measurement-times/${addDays(LAST, 1)}`).length === 1 && (await toast()) === "Change undone");
  check("…and only onboarding's time is left", (await timeGroup()) === "Measurement time | 07:00 | Readings taken earlier or later are adjusted to this time. | Change measurement time", await timeGroup());

  // ---- the toast (until Slice 10 checked on /design's gallery) ----
  // A change saved, then undone about a second later: the second toast
  // arrives while the first would still show.
  await waitFor(`!document.querySelector('[role="status"]')`, "the undo's toast to leave", 4000);
  check("no toast until something is done", (await toast()) === null);
  await click("Change measurement time");
  await pick("time", "07:15");
  await pick("date", LAST);
  await click("Save change");
  await waitFor(`document.querySelector('[role="status"]')?.textContent === "Measurement time changed"`, "the toast");
  const firstShown = Date.now();
  check("a toast says what was done", (await toast()) === "Measurement time changed", String(await toast()));
  await sleep(300); // past its 0.2 s rise, so the measurements are of it at rest
  const toastBox = await js(`(() => { const r = document.querySelector('[role="status"]').getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(innerHeight - r.bottom), innerWidth]; })()`);
  check("…centred, 96px above the bottom of the screen", Math.abs(toastBox[0] - toastBox[2] / 2) <= 1 && toastBox[1] === 96, toastBox.join(", "));
  // A tap lands on whatever is under it (design-brief.md §5).
  const underToast = await js(`(() => { const r = document.querySelector('[role="status"]').getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return el ? (el.closest('[role="status"]') ? "the toast" : el.tagName.toLowerCase()) : "nothing"; })()`);
  check("…and a tap on it goes to what is under it", underToast !== "the toast" && underToast !== "nothing", underToast);
  await screen("p-toast");
  await sleep(Math.max(0, 1000 - (Date.now() - firstShown)));
  await click("Undo this change");
  await click("Undo it");
  await waitFor(`document.querySelector('[role="status"]')?.textContent === "Change undone"`, "the second toast");
  const secondShown = Date.now();
  await sleep(1500);
  check("a second toast replaces the first, and is still there 1.5 seconds later",
    (await toast()) === "Change undone" && secondShown - firstShown < 2200 && Date.now() - firstShown > 2200,
    `${secondShown - firstShown} ms after the first; ${Date.now() - firstShown} ms in all`);
  await waitFor(`!document.querySelector('[role="status"]')`, "the second toast to leave", 3000);
  const lasted = Date.now() - secondShown;
  check("…gone by itself after about 2.2 seconds of its own", lasted >= 2000 && lasted <= 2900, `${lasted} ms`);
  check("…and the change is undone again", (await timeGroup()).startsWith("Measurement time | 07:00 | Readings taken"), await timeGroup());

  // ---- a change that starts tomorrow, and three periods ----
  rows = [{ from: null, time: "07:00" }, { from: addDays(TODAY, 1), time: "06:30" }];
  await openSettings();
  check("a change starting tomorrow: its time, and until then the old one",
    (await timeGroup()).startsWith(`Measurement time | 06:30 | From ${longDate(addDays(TODAY, 1))}. Until then, 07:00. | Undo this change`), await timeGroup());
  check("…and no new change until it starts or is undone", !(await hasButton("Change measurement time")));
  await screen("p-settings-later");
  const A = addDays(TODAY, -60), B = addDays(TODAY, -20);
  rows = [{ from: null, time: "07:00" }, { from: A, time: "07:15" }, { from: B, time: "06:30" }];
  await openSettings();
  check("three periods: Earlier, newest first",
    (await timeGroup()).includes(`Earlier | 07:15, ${dmy(A)} to ${dmy(addDays(B, -1))} | 07:00, until ${dmy(addDays(A, -1))}`), await timeGroup());

  // ---- a failed read, and the phone's width ----
  timesReply = { status: 500, body: apiError("internal") };
  await goto("/settings");
  await waitFor(`document.body.innerText.includes("Something went wrong")`, "the failure");
  check("a failed read: said, with Try again, and Log out still there", (await hasButton("Try again")) && (await hasButton("Log out")), await bodyText());
  await screen("p-settings-failed");
  await click("Try again");
  await waitFor(onSettings, "the Settings screen again");
  check("…Try again reads it", (await timeGroup()).startsWith("Measurement time | 06:30"), await timeGroup());
  await S("Emulation.setDeviceMetricsOverride", { width: 360, height: 780, deviceScaleFactor: 2, mobile: true });
  await openSettings();
  await click("Change measurement time");
  check("at 360px nothing is wider than the phone", (await wide()) <= 360, String(await wide()));
  await screen("p-settings-360");
  await S("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

  // ---- ‹ Graph, and log out ----
  await openSettings();
  await click("Graph");
  check("‹ Graph goes to the graph", await waitFor(HOME_GRAPH, "the graph") && (await path()) === "/", await path());
  await openSettings();
  await click("Log out");
  check("Log out returns to Log in", await waitFor(`document.querySelector("h1")?.textContent === "Log in"`, "Log in after log out"), await h1());
  // Offline, auth-js 2.120.0 forgets the session before it tells Supabase,
  // so she is logged out here anyway (lib/useLogOut.ts).
  await js(`localStorage.setItem("madam.auth", ${q(JSON.stringify(fakeSession))})`);
  await openSettings();
  const logouts = () => sent.filter((r) => r.path.endsWith("/auth/v1/logout")).length;
  const logoutsBefore = logouts();
  logoutReply = "offline";
  await click("Log out");
  check("Log out with no connection still returns to Log in, the session forgotten",
    (await waitFor(`document.querySelector("h1")?.textContent === "Log in"`, "Log in after an offline log out"))
      && (await js(`localStorage.getItem("madam.auth")`)) === null && logouts() === logoutsBefore + 1 && logoutReply === null,
    `${await h1()} ${logouts() - logoutsBefore}`);

  // ---- Delete account ----
  await js(`localStorage.setItem("madam.auth", ${q(JSON.stringify(fakeSession))})`);
  await openSettings();
  const deletes = () => sentOf("DELETE", "/api/me").length;
  await click("Delete account");
  check("Delete account asks in place", await has("Delete your account? Your entries, cycles and settings are erased, and so is your login. This can't be undone."), await bodyText());
  check("…with Keep my account focused, and Delete everything", (await focused()) === "Keep my account" && (await hasButton("Delete everything")), await focused());
  check("…keeping is the pink answer, deleting the red one (Slice 9)", (await answerLooks()) === "Keep my account pink, Delete everything red", await answerLooks());
  check("…in the note's place", !(await has("Deleting your account erases")));
  await screen("p-settings-delete");
  await click("Keep my account");
  check("Keep my account: the note again, the focus on Delete account, nothing sent",
    (await has("Deleting your account erases")) && (await focused()) === "Delete account" && deletes() === 0, `${await focused()} ${deletes()}`);
  deleteMeReply = "offline";
  await click("Delete account");
  await click("Delete everything");
  await waitFor(`document.body.innerText.includes("Nothing was deleted.")`, "the offline refusal");
  check("no connection: nothing was deleted, said under the button", (await has("Nothing was deleted. Check your connection and try again.")) && (await hasButton("Delete account")) && deletes() === 1, await bodyText());
  deleteMeReply = { status: 500, body: apiError("internal") };
  await click("Delete account");
  check("…asking again clears it", !(await has("Nothing was deleted.")));
  await click("Delete everything");
  await waitFor(`document.body.innerText.includes("Nothing was deleted.")`, "the 500");
  check("the server failed before its commit: nothing was deleted", (await has("Nothing was deleted. Try again.")) && deletes() === 2, await bodyText());
  deleteMeReply = { status: 502, body: apiError("identity_not_deleted") };
  await click("Delete account");
  await click("Delete everything");
  await waitFor(`document.body.innerText.includes("login couldn't be removed")`, "the 502");
  check("her data erased, her login not: said, with Try again focused",
    (await has("Your entries are erased, but your login couldn't be removed just now.")) && (await focused()) === "Try again" && deletes() === 3, `${await focused()} ${await bodyText()}`);
  check("…and no Delete account to ask again", !(await hasButton("Delete account")));
  await screen("p-settings-login-left");
  await click("Try again");
  await waitFor(`document.querySelector("h1")?.textContent === "Log in"`, "Log in after the deletion");
  check("Try again: the same request, then the log-in screen at /", deletes() === 4 && (await h1()) === "Log in" && (await path()) === "/", `${deletes()} ${await h1()} ${await path()}`);
  check("…with the toast Account deleted", (await toast()) === "Account deleted", String(await toast()));
  check("…and no session left in this browser", (await js(`localStorage.getItem("madam.auth")`)) === null);
  await screen("p-login-account-deleted");
} catch (error) {
  failed++;
  console.log("STOPPED: " + error.message);
}

const csp = consoleLines.filter((l) => /content security policy|refused to/i.test(l));
check("no Content-Security-Policy violation", csp.length === 0, csp.join(" | "));
// The failures staged above log their own failed loads; anything else is
// a fault.
const errors = consoleLines.filter((l) => /^\[(error|warning|console\.error|console\.warn|console\.warning)\]/.test(l) && !/Failed to load resource|favicon/i.test(l));
console.log(`console: ${consoleLines.length} lines, ${errors.length} errors or warnings`);
for (const line of [...new Set(errors)].slice(0, 12)) console.log("   " + line.slice(0, 220));
check("no error or warning in the console", errors.length === 0);
console.log(failed === 0 ? "ALL CHECKS PASSED" : `${failed} CHECK(S) FAILED`);
ws.close(); chrome.kill();
process.exit(failed === 0 ? 0 : 1);
