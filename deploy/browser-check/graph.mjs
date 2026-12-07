// Browser check: the home screen's graph (Slice 6, PR 8), as a person on
// a phone would use it. See README.md in this folder, and auth-screens.mjs
// for how the browser is driven.
//
// Nothing here reaches our API's data. The script stages a signed-in,
// onboarded person (a made-up session, and its own GET /api/me), and the
// server's answers: GET /api/days?from&to over 100 days of made-up
// entries, GET and PUT /api/days/{date} for the day screen, and failures.
// It reads the exact requests the page sends.
//
// So it proves what the page does, not that the page and the server
// agree: that is graph-real.mjs. How the chart itself is drawn is
// chart.mjs, on /design.
//
//   node graph.mjs <folder for screenshots> [BASE]
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BASE = process.argv[3] ?? "http://localhost:8080";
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
// The home screen is the graph: its presets are its surest sign.
const HOME_GRAPH = `Boolean(document.querySelector('[role="radiogroup"][aria-label="Range in days"]'))`;
const onHome = () => js(HOME_GRAPH);
// A tap on a button moves the focus to it, and a script's click() doesn't:
// so this focuses it first, or a check that the page moved the focus
// somewhere would pass because the focus never left.
async function click(text) {
  await js(`(() => { const b = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === ${q(text)});
    if (!b) throw new Error("no button " + ${q(text)}); b.focus(); b.click(); })()`);
  await sleep(150);
}
const hasButton = (text) => js(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === ${q(text)})`);
// Taps an answer: an option button or a chip is a label over an input.
async function choose(text) {
  await js(`(() => { const l = [...document.querySelectorAll("fieldset label")].find((l) => l.textContent.trim() === ${q(text)});
    if (!l) throw new Error("no answer " + ${q(text)}); l.click(); })()`);
  await sleep(100);
}
const chosen = () => js(`[...document.querySelectorAll("fieldset input:checked")].map((i) => i.closest("label").textContent.trim())`);
// Types into the field with that label, replacing what it held.
async function type(label, text) {
  await js(`(() => { const l = [...document.querySelectorAll("label")].find((l) => l.textContent.trim() === ${q(label)});
    if (!l) throw new Error("no field labelled " + ${q(label)}); const i = document.getElementById(l.htmlFor); i.focus(); i.select(); })()`);
  if (text === "") {
    await S("Input.dispatchKeyEvent", { type: "keyDown", key: "Backspace", code: "Backspace", windowsVirtualKeyCode: 8 });
    await S("Input.dispatchKeyEvent", { type: "keyUp", key: "Backspace", code: "Backspace", windowsVirtualKeyCode: 8 });
  } else {
    await S("Input.insertText", { text });
  }
  await sleep(100);
}
const fieldValue = (label) => js(`(() => { const l = [...document.querySelectorAll("label")].find((l) => l.textContent.trim() === ${q(label)}); return l ? document.getElementById(l.htmlFor).value : null; })()`);
// A pick in a native picker, which can't be opened headless: the input's
// value is set the way the browser sets it, and the page is told.
async function pick(type, value) {
  await js(`(() => { const i = document.querySelector('input[type="${type}"]');
    if (!i) throw new Error("no ${type} input on the screen");
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, ${q(value)});
    i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); })()`);
  await sleep(150);
}
const boxText = (type) => js(`document.querySelector('input[type="${type}"]')?.closest("label").innerText ?? "(no ${type} box)"`);
const temperatureInput = `document.querySelector('input[inputmode="decimal"]')`;
const bodyText = () => js(`document.body.innerText`);
const path = () => js(`location.pathname`);
const h1 = () => js(`document.querySelector("h1")?.textContent ?? ""`);
const has = async (s) => (await bodyText()).includes(s);
const liveLine = () => js(`document.getElementById(${temperatureInput}?.getAttribute("aria-describedby")?.split(" ")[0] ?? "")?.textContent ?? "(no line)"`);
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

// ---- the staged server ----
const ONBOARDED = { id: "00000000-0000-4000-8000-000000000000", temperature_unit: "celsius", onboarded_at: "2026-11-01T07:00:00Z" };
const NOT_ONBOARDED = { ...ONBOARDED, onboarded_at: null };
const apiError = (code, field) => ({ error: { code, ...(field ? { field } : {}), message: "a message for developers, never shown" } });
let meReply = { status: 200, body: ONBOARDED };
let rangeReply = null; // { status, body } or "offline": in place of the range

// Dates as the page writes them, counted in whole days through UTC.
const addDays = (iso, n) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const between = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
const dmy = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

// Her 100 days, set once the device's today is known: an entry on most
// days (every ninth missing), four cycle starts, yesterday measured 45
// minutes late, a disturbed reading five days ago, and an entry without a
// temperature three days ago. Today has no entry until the day screen
// saves one.
let TODAY, FIRST, STARTS;
let savedToday = null; // the entry PUT for today
let noEntries = false; // a new account: not a single entry yet
function cycleOf(date) {
  const known = STARTS.filter((s) => s <= date);
  return known.length === 0 ? { kind: "unknown" } : { kind: "in_cycle", number: known.length, day: between(known.at(-1), date) + 1 };
}
function valueOf(date) {
  const cycle = cycleOf(date);
  const day = cycle.kind === "in_cycle" ? cycle.day : 0;
  return (day >= 16 ? 3668 : 3634) + ((between(FIRST, date) * 37) % 11) * 2;
}
function rangeDay(date) {
  const cycle = cycleOf(date);
  const base = { date, fixed_time: "07:00", cycle, is_start: STARTS.includes(date) };
  if (date === TODAY) {
    if (savedToday === null) return { ...base, entry: null };
    const h = savedToday.temperature?.hundredths;
    return { ...base, entry: { reading: h ? { raw: h, value: h, measured_at: savedToday.measured_at, adjusted: false, timing: null, minutes_off: null } : null,
      disturbed: false, disturbances: [], bleeding: savedToday.bleeding, secretion_category: null, notes: null } };
  }
  if (noEntries || date < FIRST || date > TODAY || between(FIRST, date) % 9 === 4) return { ...base, entry: null };
  const value = valueOf(date);
  const late = date === addDays(TODAY, -1);
  const disturbed = date === addDays(TODAY, -5);
  const day = cycle.kind === "in_cycle" ? cycle.day : 0;
  return { ...base, entry: {
    reading: date === addDays(TODAY, -3) ? null : { raw: late ? value + 7 : value, value, measured_at: late ? "07:45" : "07:00", adjusted: late, timing: late ? "late" : null, minutes_off: late ? 45 : null },
    disturbed, disturbances: disturbed ? ["alcohol"] : [], bleeding: day >= 1 && day <= 4 ? "bleeding" : "none",
    secretion_category: day >= 12 && day <= 13 ? "milky" : day >= 9 && day <= 11 ? "sticky" : null, notes: null } };
}
const blankEntry = (changes = {}) => ({
  temperature: null, measured_at: null, bleeding: "none", secretion_category: null, sensation: null,
  secretion_amount: null, secretion_description: null, cervix_firmness: null, cervix_position: null,
  disturbances: [], symptoms: [], intercourse: null, notes: null, ...changes,
});
// GET /api/days/{date}, for the day screen.
function dayOf(date) {
  const r = rangeDay(date);
  const entry = date === TODAY ? savedToday
    : r.entry === null ? null
    : blankEntry({ temperature: r.entry.reading ? { hundredths: r.entry.reading.raw, unit: "celsius" } : null, measured_at: r.entry.reading?.measured_at ?? null, bleeding: r.entry.bleeding });
  const number = r.cycle.kind === "in_cycle" ? r.cycle.number : 0;
  return { date, fixed_time: "07:00", entry, cycle: { day: r.cycle, is_start: r.is_start, start_number: number + 1, suggest_if_bleeding: false } };
}

const ranges = []; // every GET /api/days?from&to: { from, to }
const dayRequests = []; // every request about one day: { method, date }
ws.addEventListener("message", (m) => {
  const msg = JSON.parse(m.data);
  if (msg.method !== "Fetch.requestPaused") return;
  const { requestId, request } = msg.params;
  const url = new URL(request.url);
  let reply;
  if (url.pathname === "/api/me") {
    reply = meReply;
  } else if (url.pathname === "/api/days") {
    const from = url.searchParams.get("from"), to = url.searchParams.get("to");
    ranges.push({ from, to });
    const days = [];
    for (let d = from; d <= to; d = addDays(d, 1)) days.push(rangeDay(d));
    reply = rangeReply ?? { status: 200, body: { from, to, unit: "celsius", first_entry: noEntries ? null : FIRST, days } };
  } else {
    const date = url.pathname.split("/")[3];
    dayRequests.push({ method: request.method, date });
    if (request.method === "PUT") {
      const body = JSON.parse(request.postData);
      if (date === TODAY && "entry" in body) savedToday = body.entry;
    }
    reply = { status: 200, body: dayOf(date) };
  }
  if (reply === "offline") return void S("Fetch.failRequest", { requestId, errorReason: "InternetDisconnected" });
  setTimeout(() => void S("Fetch.fulfillRequest", { requestId, responseCode: reply.status,
    responseHeaders: [{ name: "Content-Type", value: "application/json" }, { name: "Cache-Control", value: "no-store" }],
    body: Buffer.from(JSON.stringify(reply.body)).toString("base64") }), reply.delay ?? 0);
});
await S("Fetch.enable", { patterns: [{ urlPattern: "*/api/me" }, { urlPattern: "*/api/days*" }] });

const fakeSession = { access_token: "eyJhbGciOiJFUzI1NiIsImtpZCI6IngifQ.eyJzdWIiOiJ4In0.AAAA", refresh_token: "made-up", token_type: "bearer",
  expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: "00000000-0000-4000-8000-000000000000", aud: "authenticated", email: "someone@example.com", app_metadata: {}, user_metadata: {}, created_at: "2026-11-12T00:00:00Z" } };
const deviceDay = (offset) => js(`(() => { const d = new Date(); d.setDate(d.getDate() + ${offset});
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); })()`);

// ---- the graph's own helpers ----
const address = () => js(`location.pathname + location.search`);
const lastRange = () => ranges.at(-1);
const columns = () => js(`document.querySelectorAll("[data-column]").length`);
const title = () => js(`(() => { const p = [...document.querySelectorAll("main p")].find((p) => /^\\d\\d\\/\\d\\d\\/\\d{4} to \\d\\d\\/\\d\\d\\/\\d{4}/.test(p.textContent)); return p ? p.innerText.replace(/\\s+/g, " ") : null; })()`);
const disabled = (label) => js(`document.querySelector('button[aria-label=${q(label)}]')?.disabled ?? "no button"`);
const pressIcon = async (label) => { await js(`document.querySelector('button[aria-label=${q(label)}]').click()`); await sleep(150); };
async function preset(label) {
  await js(`[...document.querySelectorAll('[aria-label="Range in days"] label')].find((l) => l.textContent.trim() === ${q(label)}).click()`);
  await sleep(150);
}
const loaded = (n) => waitFor(`document.querySelectorAll("[data-column]").length === ${n}`, `${n} columns`);
// A pick in one of the two date boxes, by its label.
async function pickBox(label, value) {
  await js(`(() => { const l = [...document.querySelectorAll("label")].find((l) => l.querySelector('input[type="date"]') && l.innerText.trim().startsWith(${q(label)}));
    if (!l) throw new Error("no date box " + ${q(label)}); const i = l.querySelector("input");
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, ${q(value)});
    i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); })()`);
  await sleep(150);
}
// A real tap in the middle of a day's column.
async function tapDay(date) {
  const at = await js(`(() => { const c = document.querySelector('[data-column][data-date="${date}"]'); c.scrollIntoView({ block: "center" });
    const b = c.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * 0.4 }; })()`);
  for (const type of ["mousePressed", "mouseReleased"]) await S("Input.dispatchMouseEvent", { type, x: at.x, y: at.y, button: "left", clickCount: 1 });
  await sleep(200);
}
const legendOpen = () => js(`document.body.innerText.includes("On the graph")`);
async function key(name, code, keyCode) {
  await S("Input.dispatchKeyEvent", { type: "keyDown", key: name, code, windowsVirtualKeyCode: keyCode });
  await S("Input.dispatchKeyEvent", { type: "keyUp", key: name, code, windowsVirtualKeyCode: keyCode });
  await sleep(100);
}

try {
  await goto("/design");
  await js(`localStorage.setItem("madam.auth", ${q(JSON.stringify(fakeSession))}); localStorage.removeItem("madam.showRaw")`);
  TODAY = await deviceDay(0);
  FIRST = addDays(TODAY, -100);
  STARTS = [2, 30, 58, 86].map((n) => addDays(FIRST, n));

  // ---- the first look ----
  await goto("/");
  await waitFor(HOME_GRAPH, "the graph");
  await loaded(14);
  check("the title is today's date", (await h1()).endsWith(dmy(TODAY)), await h1());
  check("the line under it: her cycle day, and nothing logged yet", await has("Cycle 4, day 15. Nothing logged yet today."), await bodyText());
  check("one request for the last 14 days, ending today", ranges.length === 1 && lastRange().from === addDays(TODAY, -13) && lastRange().to === TODAY, q(ranges));
  check("the address is plain /", (await address()) === "/", await address());
  check("the window's title and length", (await title()) === `${dmy(addDays(TODAY, -13))} to ${dmy(TODAY)} 14 days`, await title());
  check("› is off at today, ‹ is on", (await disabled("Later days")) === true && (await disabled("Earlier days")) === false);
  check("the sticky button adds today's entry", await hasButton("Add today's entry"));
  check("the presets say 14, and no date boxes", (await js(`document.querySelector('[aria-label="Range in days"] input:checked')?.closest("label").textContent.trim()`)) === "14" && (await js(`document.querySelectorAll('input[type="date"]').length`)) === 0);
  await shot("p-graph-home");

  // ---- a new account: not one reading yet, and still a chart ----
  noEntries = true;
  await goto("/?days=7");
  await loaded(7);
  check("with no entry at all: the temperature axis, 36.2 to 37.0", q(await js(`[...document.querySelectorAll(".recharts-cartesian-axis-tick-value")].map((t) => t.textContent)`)) === q(["36.2", "36.3", "36.4", "36.5", "36.6", "36.7", "36.8", "36.9", "37.0"]),
    q(await js(`[...document.querySelectorAll(".recharts-cartesian-axis-tick-value")].map((t) => t.textContent)`)));
  check("…the dates under it, today shaded, and no dot", (await js(`document.querySelectorAll('[data-row="date"]').length`)) === 7 && (await js(`Boolean(document.querySelector("rect.fill-blush"))`)) && (await js(`document.querySelectorAll("[data-dot]").length`)) === 0);
  check("…and ‹ off: nothing earlier to see", (await disabled("Earlier days")) === true);
  await shot("p-graph-empty");
  noEntries = false;

  // ---- presets and paging (the address is replaced, never pushed) ----
  const depth = await js("history.length");
  await preset("30");
  await loaded(30);
  check("30: the address says so, and 30 days are read", (await address()) === "/?days=30" && lastRange().from === addDays(TODAY, -29), `${await address()} ${q(lastRange())}`);
  await pressIcon("Earlier days");
  await loaded(30);
  check("‹ pages by the whole window", (await address()) === `/?days=30&to=${addDays(TODAY, -30)}` && lastRange().to === addDays(TODAY, -30), await address());
  check("…and › comes on", (await disabled("Later days")) === false);
  let pages = 0;
  while ((await disabled("Earlier days")) === false && pages < 10) { await pressIcon("Earlier days"); pages++; }
  await loaded(30);
  check("‹ stops at her first entry: the window starts there", lastRange().from === FIRST && (await disabled("Earlier days")) === true, `${pages} more pages, ${q(lastRange())}`);
  await preset("90");
  await loaded(90);
  check("90 keeps the end, moved so it doesn't start before her first entry", (await address()) === `/?days=90&to=${addDays(FIRST, 89)}`, await address());
  await pressIcon("Later days");
  await loaded(90);
  check("› stops at today", lastRange().to === TODAY && (await disabled("Later days")) === true && (await address()) === "/?days=90", await address());
  check("paging and presets replace the address: Back won't walk through them", (await js("history.length")) === depth, `${depth} then ${await js("history.length")}`);

  // ---- Custom (AC-11) ----
  await preset("Custom");
  check("Custom keeps the window and writes both ends", (await address()) === `/?from=${addDays(TODAY, -89)}&to=${TODAY}`, await address());
  check("…with From and To boxes, and the rule", (await js(`document.querySelectorAll('input[type="date"]').length`)) === 2 && (await has("Up to 90 days.")));
  const before = await address();
  await pickBox("From", addDays(TODAY, -95));
  check("a start more than 90 days before the end is refused, and nothing moves", (await has(`Pick a date from ${dmy(addDays(TODAY, -89))} to ${dmy(TODAY)}.`)) && (await address()) === before, await address());
  await pickBox("To", addDays(TODAY, 1));
  check("a future end is refused", (await has(`Pick a date from ${dmy(addDays(TODAY, -89))} to ${dmy(TODAY)}.`)) && (await address()) === before, await bodyText());
  await pickBox("To", addDays(TODAY, -80));
  await loaded(10);
  check("an end 10 days after the start is taken: 10 days", (await address()) === `/?from=${addDays(TODAY, -89)}&to=${addDays(TODAY, -80)}` && (await title()).endsWith("10 days"), `${await address()} ${await title()}`);
  await pickBox("From", addDays(FIRST, -1));
  check("a start before her first entry is refused", (await has(`Pick a date from ${dmy(FIRST)} to ${dmy(addDays(TODAY, -80))}.`)) && (await address()).includes(`from=${addDays(TODAY, -89)}`), await bodyText());
  await shot("p-graph-custom");
  await pressIcon("Later days");
  await loaded(10);
  check("the arrows page a custom range by its own length", (await address()) === `/?from=${addDays(TODAY, -79)}&to=${addDays(TODAY, -70)}`, await address());

  // ---- addresses typed or saved ----
  for (const [what, typed, expected] of [
    ["a length that isn't a preset", "/?days=13", "/"],
    ["an end before the start", `/?from=${TODAY}&to=${FIRST}`, "/"],
    ["91 days", `/?from=${addDays(TODAY, -90)}&to=${TODAY}`, "/"],
    ["a future end", `/?days=7&to=${addDays(TODAY, 2)}`, "/"],
    ["a preset ending today, written out", `/?days=7&to=${TODAY}`, "/?days=7"],
    ["a saved paged window", `/?days=7&to=${addDays(TODAY, -20)}`, `/?days=7&to=${addDays(TODAY, -20)}`],
  ]) {
    await goto(typed);
    await waitFor(HOME_GRAPH, "the graph");
    await sleep(150);
    check(`typed address, ${what}: becomes ${expected}`, (await address()) === expected, await address());
  }

  // ---- the legend and "Show raw readings" (AC-15) ----
  await goto("/?days=7");
  await loaded(7);
  check("the legend starts closed", !(await legendOpen()) && (await js(`document.querySelector('button[aria-label="What the marks mean"]').getAttribute("aria-expanded")`)) === "false");
  await pressIcon("What the marks mean");
  check("ⓘ opens it, and says so", (await legendOpen()) && (await js(`document.querySelector('button[aria-label="What the marks mean"]').getAttribute("aria-expanded")`)) === "true");
  check("…with her own time in its first line", await has("Reading, adjusted to 07:00 when taken early or late"));
  check("…and no raw-reading line while raw readings are off", !(await has("Raw reading, before the time adjustment")));
  await shot("p-graph-legend");
  await key("Escape", "Escape", 27);
  check("Escape closes it", !(await legendOpen()));
  await pressIcon("What the marks mean");
  await js(`document.querySelector("h1").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))`);
  await sleep(100);
  check("a tap elsewhere closes it", !(await legendOpen()));
  await pressIcon("What the marks mean");
  check("no raw readings yet", (await js(`document.querySelectorAll("[data-ghost]").length`)) === 0);
  await js(`[...document.querySelectorAll("label")].find((l) => l.textContent.trim() === "Show raw readings").click()`);
  await sleep(150);
  check("the switch shows yesterday's raw reading, 45 minutes late", JSON.stringify(await js(`[...document.querySelectorAll("[data-ghost]")].map((g) => g.dataset.ghost)`)) === JSON.stringify([addDays(TODAY, -1)]));
  check("…remembered on this device", (await js(`localStorage.getItem("madam.showRaw")`)) === "true");
  await goto("/?days=7");
  await loaded(7);
  check("…and still on after a reload", (await js(`document.querySelectorAll("[data-ghost]").length`)) === 1);
  await pressIcon("What the marks mean");
  await js(`[...document.querySelectorAll("label")].find((l) => l.textContent.trim() === "Show raw readings").click()`);
  await key("Escape", "Escape", 27);

  // ---- a tap opens the day, and Back returns to the same graph ----
  const readsBefore = ranges.length;
  await tapDay(addDays(TODAY, -2));
  await settle("the day");
  check("a tap opens that day's own screen", (await path()) === `/day/${addDays(TODAY, -2)}`, await path());
  await click("Back");
  await waitFor(HOME_GRAPH, "the graph");
  await loaded(7);
  check("Back returns to the same address", (await address()) === "/?days=7", await address());
  check("…and the graph is read again", ranges.length === readsBefore + 1, `${ranges.length - readsBefore} reads`);
  await tapDay(addDays(TODAY, -2));
  await settle("the day");
  await js("history.back()");
  await waitFor(HOME_GRAPH, "the graph");
  check("the browser's own Back does the same", (await address()) === "/?days=7", await address());

  // ---- today's entry, saved, then back ----
  await click("Add today's entry");
  await settle("today");
  check("\"Add today's entry\" opens today", (await path()) === `/day/${TODAY}`, await path());
  await type("Temperature", "36.50");
  await click("Save entry");
  await waitFor(HOME_GRAPH, "the graph");
  await loaded(7);
  check("saved: back on the same graph", (await address()) === "/?days=7", await address());
  check("…which says so", (await js(`document.querySelector('[role="status"]')?.textContent`)) === "Entry saved");
  check("…above today's button, which sits at the bottom of the screen", await js(`(() => {
    const t = document.querySelector('[role="status"]').getBoundingClientRect();
    const b = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Edit today's entry").getBoundingClientRect();
    return t.bottom <= b.top && innerHeight - b.bottom < 20; })()`), await js(`JSON.stringify([document.querySelector('[role="status"]')?.getBoundingClientRect(), innerHeight])`));
  await screen("p-graph-saved");
  await waitFor(`document.body.innerText.includes("This morning: 36.50 °C.")`, "the new line");
  check("…the line says this morning's temperature", await has("Cycle 4, day 15. This morning: 36.50 °C."), await bodyText());
  check("…the button now edits it", await hasButton("Edit today's entry"));
  check("…and today has its dot, read again", await js(`Boolean(document.querySelector('[data-dot="${TODAY}"]'))`));

  // ---- read again when the tab comes back ----
  const readsVisible = ranges.length;
  await js(`document.dispatchEvent(new Event("visibilitychange"))`);
  await sleep(300);
  check("the tab coming back into view reads the graph again", ranges.length === readsVisible + 1, `${ranges.length - readsVisible} reads`);

  // ---- failures ----
  rangeReply = "offline";
  await goto("/?days=7");
  await waitFor(`document.body.innerText.includes("Can't reach the server")`, "the offline line");
  check("no connection: said so, with a way to try again", (await has("Can't reach the server. Check your connection and try again.")) && (await hasButton("Try again")));
  check("…and the controls still work", (await onHome()) && (await disabled("Later days")) === true);
  rangeReply = null;
  await click("Try again");
  await loaded(7);
  check("Try again reads it", (await columns()) === 7);
  rangeReply = { status: 401, body: apiError("unauthorized") };
  await goto("/");
  await waitFor(`document.body.innerText.includes("Your session wasn't accepted")`, "the 401 line");
  check("a refused session: said so", await has("Your session wasn't accepted. Log out and log in again."));
  // On the graph, the next read finds her setup gone (409): the app reads
  // her account again and shows onboarding.
  rangeReply = null;
  await goto("/");
  await loaded(14);
  rangeReply = { status: 409, body: apiError("not_onboarded") };
  meReply = { status: 200, body: NOT_ONBOARDED };
  await js(`document.dispatchEvent(new Event("visibilitychange"))`);
  check("not onboarded after all: onboarding", await waitFor(`document.querySelector("h1")?.textContent === "Set up your chart"`, "onboarding"), await h1());
  rangeReply = null;
  meReply = { status: 200, body: ONBOARDED };

  // ---- a narrow phone ----
  await S("Emulation.setDeviceMetricsOverride", { width: 360, height: 780, deviceScaleFactor: 2, mobile: true });
  await goto("/?days=90");
  await loaded(90);
  // A phone widens its page to fit what overflows, and innerWidth with
  // it, so the width is checked against 360 itself.
  const wide = () => js(`[innerWidth, document.documentElement.scrollWidth]`);
  check("at 360px nothing is wider than the phone", q(await wide()) === q([360, 360]), q(await wide()));
  check("…ⓘ sits above the presets, inside the margin", await js(`(() => { const s = document.querySelector('[aria-label="Range in days"]').getBoundingClientRect(), i = document.querySelector('button[aria-label="What the marks mean"]').getBoundingClientRect();
    return i.bottom <= s.top && i.right <= 344.5 && s.right <= 344.5; })()`));
  await preset("Custom");
  check("…and so do the two date boxes", q(await wide()) === q([360, 360]), q(await wide()));
  await js(`document.querySelector("[data-column]").scrollIntoView({ block: "center" })`);
  await sleep(200);
  // Only the screen, scrolled to the chart: a whole-page capture squeezes
  // the chart (tech-stack.md §8).
  await screen("p-graph-360");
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
