// Browser check: Cycle view on the home screen (Slice 7), as a person on a
// phone would use it. See README.md in this folder, and auth-screens.mjs
// for how the browser is driven.
//
// Nothing here reaches our API's data. The script stages a signed-in,
// onboarded person and the server's answers, GET /api/cycles among them,
// over a few made-up histories: an unknown start, a known one with days
// before it, no start at all, nothing at all, and a 150-day cycle. It
// reads the exact requests the page sends.
//
// So it proves what the page does, not that the page and the server agree:
// that is cycle-real.mjs. Dates view is graph.mjs, and how the chart is
// drawn is chart.mjs.
//
//   node cycle.mjs <folder for screenshots> [BASE]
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
const ONBOARDED = { id: "00000000-0000-4000-8000-000000000000", temperature_unit: "celsius", onboarded_at: "2026-11-01T07:00:00Z" };
const apiError = (code, field) => ({ error: { code, ...(field ? { field } : {}), message: "a message for developers, never shown" } });
let meReply = { status: 200, body: ONBOARDED };
let cyclesReply = null; // { status, body } or "offline": in place of the cycles
let rangeReply = null; // the same, in place of the days
let cyclesDelay = 0;
let rangeDelay = 0;

// Dates as the page writes them, counted in whole days through UTC.
const addDays = (iso, n) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const between = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
const dmy = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

// Her history: her first entry (null: none), her cycle starts, and whether
// she answered "I don't know". An entry every day from the first to today.
let TODAY;
let world = { first: null, starts: [], unknown: false };
function cycleOf(date) {
  const known = world.starts.filter((s) => s <= date);
  if (known.length === 0) return { kind: world.unknown ? "unknown" : "outside" };
  return { kind: "in_cycle", number: known.length, day: between(known.at(-1), date) + 1 };
}
// GET /api/cycles, by the same rules as internal/api/cycles.go.
function cyclesAnswer() {
  const { first, starts, unknown } = world;
  const before = first !== null && (starts.length === 0 || first < starts[0])
    ? { kind: unknown ? "unknown" : "outside", from: first, to: starts.length === 0 ? null : addDays(starts[0], -1) } : null;
  return { before, cycles: starts.map((start, i) => ({ number: i + 1, start, end: i + 1 < starts.length ? addDays(starts[i + 1], -1) : null, length: i + 1 < starts.length ? between(start, starts[i + 1]) : null })) };
}
function rangeDay(date) {
  const cycle = cycleOf(date);
  const base = { date, fixed_time: "07:00", unit: "celsius", cycle, is_start: world.starts.includes(date) };
  if (world.first === null || date < world.first || date > TODAY) return { ...base, entry: null };
  const day = cycle.kind === "in_cycle" ? cycle.day : 0;
  const value = (day >= 16 ? 3668 : 3634) + ((between("2026-01-01", date) * 37) % 11 + 11) % 11 * 2;
  return { ...base, entry: { reading: { raw: value, value, measured_at: "07:00", adjusted: false, timing: null, minutes_off: null },
    disturbed: false, disturbances: [], bleeding: day >= 1 && day <= 4 ? "bleeding" : "none", secretion_category: day >= 12 && day <= 13 ? "milky" : null, notes: null } };
}
// GET /api/days/{date}, for the line under the title and the day screen.
function dayOf(date) {
  const r = rangeDay(date);
  const entry = r.entry === null ? null : { temperature: { hundredths: r.entry.reading.raw, unit: "celsius" }, measured_at: "07:00", bleeding: r.entry.bleeding, secretion_category: null, sensation: null,
    secretion_amount: null, secretion_description: null, cervix_firmness: null, cervix_position: null, disturbances: [], symptoms: [], intercourse: null, notes: null };
  return { date, fixed_time: "07:00", unit: "celsius", entry, cycle: { day: r.cycle, is_start: r.is_start, start_number: (r.cycle.number ?? 0) + 1, suggest_if_bleeding: false } };
}

const reads = []; // in order: "cycles", or "from..to" for GET /api/days
ws.addEventListener("message", (m) => {
  const msg = JSON.parse(m.data);
  if (msg.method !== "Fetch.requestPaused") return;
  const { requestId, request } = msg.params;
  const url = new URL(request.url);
  let reply;
  if (url.pathname === "/api/me") {
    reply = meReply;
  } else if (url.pathname === "/api/cycles") {
    reads.push("cycles");
    reply = cyclesReply ?? { status: 200, delay: cyclesDelay, body: cyclesAnswer() };
  } else if (url.pathname === "/api/days") {
    const from = url.searchParams.get("from"), to = url.searchParams.get("to");
    reads.push(`${from}..${to}`);
    const days = [];
    for (let d = from; d <= to; d = addDays(d, 1)) days.push(rangeDay(d));
    reply = rangeReply ?? { status: 200, delay: rangeDelay, body: { from, to, unit: "celsius", first_entry: world.first, days } };
  } else {
    reply = { status: 200, body: dayOf(url.pathname.split("/")[3]) };
  }
  if (reply === "offline") return void S("Fetch.failRequest", { requestId, errorReason: "InternetDisconnected" });
  setTimeout(() => void S("Fetch.fulfillRequest", { requestId, responseCode: reply.status,
    responseHeaders: [{ name: "Content-Type", value: "application/json" }, { name: "Cache-Control", value: "no-store" }],
    body: Buffer.from(JSON.stringify(reply.body)).toString("base64") }), reply.delay ?? 0);
});
await S("Fetch.enable", { patterns: [{ urlPattern: "*/api/me" }, { urlPattern: "*/api/days*" }, { urlPattern: "*/api/cycles" }] });

const fakeSession = { access_token: "eyJhbGciOiJFUzI1NiIsImtpZCI6IngifQ.eyJzdWIiOiJ4In0.AAAA", refresh_token: "made-up", token_type: "bearer",
  expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: "00000000-0000-4000-8000-000000000000", aud: "authenticated", email: "someone@example.com", app_metadata: {}, user_metadata: {}, created_at: "2026-11-12T00:00:00Z" } };
const deviceDay = (offset) => js(`(() => { const d = new Date(); d.setDate(d.getDate() + ${offset});
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); })()`);

// ---- Cycle view's own helpers ----
const address = () => js(`location.pathname + location.search`);
const PREVIOUS = "Previous cycle", NEXT = "Next cycle";
const disabled = (label) => js(`document.querySelector('button[aria-label=${q(label)}]')?.disabled ?? "no button"`);
const pressIcon = async (label) => { await js(`document.querySelector('button[aria-label=${q(label)}]').click()`); await sleep(150); };
// The name and the dates between the arrows, on one line each.
const title = () => js(`(() => { const b = document.querySelector('button[aria-label="Previous cycle"], button[aria-label="Earlier days"]');
  const p = b?.parentElement.querySelector("p"); return p ? p.innerText.replace(/\\n+/g, " | ") : null; })()`);
async function view(name) {
  await js(`[...document.querySelectorAll('[aria-label="Graph view"] label')].find((l) => l.textContent.trim() === ${q(name)}).click()`);
  await sleep(150);
}
const viewShown = () => js(`document.querySelector('[aria-label="Graph view"] input:checked')?.closest("label").textContent.trim()`);
const presets = () => js(`Boolean(document.querySelector('[aria-label="Range in days"]'))`);
// The chart shows exactly these days, from first to last.
const loaded = (from, to) => waitFor(`(() => { const c = [...document.querySelectorAll("[data-column]")]; return c.length === ${between(from, to) + 1} && c[0].dataset.date === "${from}"; })()`, `${from} to ${to}`);
const dayRow = () => js(`[...document.querySelectorAll('[data-row="day"]')].map((e) => e.textContent.trim()).filter(Boolean)`);
// A real tap in the middle of a day's column.
async function tapDay(date) {
  const at = await js(`(() => { const c = document.querySelector('[data-column][data-date="${date}"]'); c.scrollIntoView({ block: "center" });
    const b = c.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * 0.4 }; })()`);
  for (const type of ["mousePressed", "mouseReleased"]) await S("Input.dispatchMouseEvent", { type, x: at.x, y: at.y, button: "left", clickCount: 1 });
  await sleep(200);
}
async function key(name, code, keyCode) {
  await S("Input.dispatchKeyEvent", { type: "keyDown", key: name, code, windowsVirtualKeyCode: keyCode });
  await S("Input.dispatchKeyEvent", { type: "keyUp", key: name, code, windowsVirtualKeyCode: keyCode });
  await sleep(100);
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const longDate = (iso) => `${WEEKDAYS[new Date(iso + "T00:00:00Z").getUTCDay()]} ${dmy(iso)}`;
const popupOpen = () => js(`Boolean(document.querySelector("dialog[open]"))`);
const popupTitle = () => js(`document.querySelector("dialog h2")?.textContent ?? null`);
const popupHas = (s) => js(`(document.querySelector("dialog")?.innerText ?? "").includes(${q(s)})`);
const popupDisabled = (label) => js(`document.querySelector('dialog button[aria-label=${q(label)}]')?.disabled ?? "no button"`);

try {
  await goto(DOORWAY);
  await js(`localStorage.setItem("madam.auth", ${q(JSON.stringify(fakeSession))}); localStorage.removeItem("madam.showRaw")`);
  TODAY = await deviceDay(0);
  const ago = (n) => addDays(TODAY, -n);
  // "I don't know", then four starts: today is day 5 of cycle 4.
  const FIRST = ago(110), S1 = ago(89), S2 = ago(61), S3 = ago(32), S4 = ago(4);
  const USUAL = { first: FIRST, starts: [S1, S2, S3, S4], unknown: true };
  world = USUAL;

  // ---- the toggle (AC-18) ----
  await goto("/?days=30");
  await waitFor(HOME_GRAPH, "the graph");
  await loaded(ago(29), TODAY);
  check("the home screen opens on Dates, and reads no cycles", (await viewShown()) === "Dates" && !reads.includes("cycles"), q(reads));
  const depth = await js("history.length");
  reads.length = 0;
  await view("Cycle");
  await loaded(S4, TODAY);
  check("Cycle opens the current cycle", (await title()) === `Cycle 4 | ${dmy(S4)} to today`, await title());
  check("…reading the cycles, then exactly that cycle's days", q(reads) === q(["cycles", `${S4}..${TODAY}`]), q(reads));
  check("…the address says so, and keeps the Dates range", (await address()) === "/?days=30&view=cycle", await address());
  check("…day 1 is the first column, marked as a start", (await dayRow()).join() === "1,2,3,4,5" && (await js(`Boolean(document.querySelector('[data-start="${S4}"]'))`)), q(await dayRow()));
  check("…the presets are gone", !(await presets()));
  check("…› is off, ‹ is on", (await disabled(NEXT)) === true && (await disabled(PREVIOUS)) === false);
  check("…and 5 days take 5 of 14 columns", await js(`(() => { const c = document.querySelector("[data-column]").getBoundingClientRect().width; return Math.abs(c * 14 - 326) < 0.1; })()`));
  await js(`document.querySelector("h1").scrollIntoView()`);
  await screen("p-cycle-current");

  // ---- ‹ and › (AC-19) ----
  reads.length = 0;
  await pressIcon(PREVIOUS);
  await loaded(S3, addDays(S4, -1));
  check("‹ shows the cycle before, from its day 1 to its last day", (await title()) === `Cycle 3 | ${dmy(S3)} to ${dmy(addDays(S4, -1))}`, await title());
  check("…named by its first day, with one read", (await address()) === `/?days=30&view=cycle&cycle=${S3}` && q(reads) === q([`${S3}..${addDays(S4, -1)}`]), `${await address()} ${q(reads)}`);
  check("…and › is on", (await disabled(NEXT)) === false);
  await js(`document.querySelector("h1").scrollIntoView()`);
  await screen("p-cycle-finished");
  await pressIcon(PREVIOUS);
  await loaded(S2, addDays(S3, -1));
  await pressIcon(PREVIOUS);
  await loaded(S1, addDays(S2, -1));
  check("…cycle 1", (await title()) === `Cycle 1 | ${dmy(S1)} to ${dmy(addDays(S2, -1))}`, await title());
  await pressIcon(PREVIOUS);
  await loaded(FIRST, addDays(S1, -1));
  check("…then the unknown-start cycle, with ? and no numbers (AC-20)", (await title()) === `Cycle ? (start unknown) | until ${dmy(addDays(S1, -1))}` && (await dayRow()).every((t) => t === "?") && (await dayRow()).length > 0, `${await title()} ${q(await dayRow())}`);
  check("…where ‹ is off", (await disabled(PREVIOUS)) === true && (await disabled(NEXT)) === false);
  await js(`document.querySelector("h1").scrollIntoView()`);
  await screen("p-cycle-unknown");
  await pressIcon(NEXT);
  await loaded(S1, addDays(S2, -1));
  check("› goes forward again", (await address()) === `/?days=30&view=cycle&cycle=${S1}`, await address());
  check("the toggle and the arrows replace the address: Back won't walk through them", (await js("history.length")) === depth, `${depth} then ${await js("history.length")}`);

  // ---- back to Dates, and Cycle again ----
  await view("Dates");
  await loaded(ago(29), TODAY);
  check("Dates returns to the range she left", (await address()) === "/?days=30" && (await presets()), await address());
  await view("Cycle");
  await loaded(S4, TODAY);
  check("Cycle is the current one again, not the one she left", (await address()) === "/?days=30&view=cycle", await address());

  // ---- addresses typed or saved ----
  for (const [what, typed, expected, from, to] of [
    ["a date inside a cycle", `/?view=cycle&cycle=${addDays(S3, 10)}`, `/?view=cycle&cycle=${S3}`, S3, addDays(S4, -1)],
    ["the current cycle's own start", `/?view=cycle&cycle=${S4}`, "/?view=cycle", S4, TODAY],
    ["a date before her first entry", `/?view=cycle&cycle=${addDays(FIRST, -30)}`, `/?view=cycle&cycle=${FIRST}`, FIRST, addDays(S1, -1)],
    ["a future date", `/?view=cycle&cycle=${addDays(TODAY, 2)}`, "/?view=cycle", S4, TODAY],
    ["a number", "/?view=cycle&cycle=3", "/?view=cycle", S4, TODAY],
  ]) {
    await goto(typed);
    await loaded(from, to);
    check(`typed address, ${what}: becomes ${expected}`, (await address()) === expected, await address());
  }

  // ---- the popup on a cycle's page ----
  await goto(`/?view=cycle&cycle=${S3}`);
  await loaded(S3, addDays(S4, -1));
  const D = addDays(S3, 20);
  const depthPopup = await js("history.length");
  await tapDay(D);
  check("a tap opens the popup on that day, pushed", (await popupTitle()) === longDate(D) && (await address()) === `/?view=cycle&cycle=${S3}&day=${D}` && (await js("history.length")) === depthPopup + 1, `${await popupTitle()} ${await address()}`);
  check("…with its cycle day", await popupHas("Cycle 3, day 21"));
  await key("ArrowLeft", "ArrowLeft", 37);
  check("← steps a day back on the same page", (await address()) === `/?view=cycle&cycle=${S3}&day=${addDays(D, -1)}`, await address());
  await js("history.back()");
  await sleep(200);
  check("the phone's Back closes it, on the same cycle", !(await popupOpen()) && (await address()) === `/?view=cycle&cycle=${S3}`, await address());
  check("…and the focus is back on the day's column", (await js(`document.activeElement?.dataset?.date`)) === addDays(D, -1), await js(`document.activeElement?.outerHTML.slice(0, 80)`));

  // ---- a step out of the cycle moves to the one holding that day (AC-22) ----
  await goto("/?view=cycle");
  await loaded(S4, TODAY);
  const depthStep = await js("history.length");
  await tapDay(S4);
  check("on the current cycle's day 1", (await popupHas("Cycle 4, day 1")) && (await popupHas("Cycle 4 starts on this day.")));
  rangeDelay = 1000;
  reads.length = 0;
  await js(`document.querySelector('dialog button[aria-label="Previous day"]').click()`);
  await sleep(200);
  const E3 = addDays(S4, -1);
  check("‹ steps to the last day of cycle 3, and the graph behind moves there", (await popupTitle()) === longDate(E3) && (await title()) === `Cycle 3 | ${dmy(S3)} to ${dmy(E3)}`, `${await popupTitle()} ${await title()}`);
  check("…while its days are read, the popup waits", await popupHas("Loading…"));
  rangeDelay = 0;
  await loaded(S3, E3);
  check("…one read, the address replaced", q(reads) === q([`${S3}..${E3}`]) && (await address()) === `/?view=cycle&cycle=${S3}&day=${E3}` && (await js("history.length")) === depthStep + 1, `${q(reads)} ${await address()}`);
  check("…then shows the day, its column shaded", (await popupHas("Cycle 3, day 28")) && (await js(`document.querySelector("[data-selected]")?.dataset.selected`)) === E3);
  await click("Close");
  check("Close stays on cycle 3, with the focus on that day", !(await popupOpen()) && (await address()) === `/?view=cycle&cycle=${S3}` && (await title()).startsWith("Cycle 3 |") && (await js(`document.activeElement?.dataset?.date`)) === E3, `${await address()} ${await title()}`);
  await tapDay(E3);
  await key("ArrowRight", "ArrowRight", 39);
  await loaded(S4, TODAY);
  check("→ from cycle 3's last day: the current cycle, unnamed in the address", (await popupTitle()) === longDate(S4) && (await address()) === `/?view=cycle&day=${S4}`, `${await popupTitle()} ${await address()}`);
  await js("history.back()");
  await sleep(200);
  check("…and the phone's Back closes it there", !(await popupOpen()) && (await address()) === "/?view=cycle", await address());
  await tapDay(TODAY);
  check("today: › is off", (await popupDisabled("Next day")) === true && (await popupDisabled("Previous day")) === false);
  await click("Close");
  await goto(`/?view=cycle&day=${S1}`);
  await waitFor(`document.querySelector("dialog[open]")`, "the popup");
  await loaded(S1, addDays(S2, -1));
  await key("ArrowLeft", "ArrowLeft", 37);
  await loaded(FIRST, addDays(S1, -1));
  check("← from cycle 1's day 1: into the unknown-start cycle", (await popupTitle()) === longDate(addDays(S1, -1)) && (await title()).startsWith("Cycle ? (start unknown)"), `${await popupTitle()} ${await title()}`);
  await goto(`/?view=cycle&day=${FIRST}`);
  await waitFor(`document.querySelector("dialog[open]")`, "the popup");
  await loaded(FIRST, addDays(S1, -1));
  check("her first entry: ‹ is off", (await popupDisabled("Previous day")) === true && (await popupDisabled("Next day")) === false);
  await key("ArrowLeft", "ArrowLeft", 37);
  check("…and ← does nothing", (await popupTitle()) === longDate(FIRST) && (await address()) === `/?view=cycle&cycle=${FIRST}&day=${FIRST}`, await address());
  // A start marked before her first entry: the cycle's empty days show,
  // and can be stepped to.
  world = { first: ago(10), starts: [ago(20)], unknown: false };
  await goto(`/?view=cycle&day=${ago(19)}`);
  await waitFor(`document.querySelector("dialog[open]")`, "the popup");
  await loaded(ago(20), TODAY);
  await key("ArrowLeft", "ArrowLeft", 37);
  check("a start before her first entry: ‹ reaches it, and stops there", (await popupTitle()) === longDate(ago(20)) && (await popupHas("Nothing logged on this day.")) && (await popupDisabled("Previous day")) === true, await popupTitle());
  // Between the parts of a long cycle.
  world = { first: ago(149), starts: [ago(149)], unknown: false };
  await goto(`/?view=cycle&day=${ago(89)}`);
  await waitFor(`document.querySelector("dialog[open]")`, "the popup");
  await loaded(ago(89), TODAY);
  await key("ArrowLeft", "ArrowLeft", 37);
  await loaded(ago(149), ago(90));
  check("from day 61 of a long cycle to day 60: its earlier part", (await popupHas("Cycle 1, day 60")) && (await title()).startsWith("Cycle 1, days 1 to 60 |"), await title());
  world = USUAL;
  await goto(`/?view=cycle&cycle=${S3}`);
  await loaded(S3, addDays(S4, -1));

  // ---- her starts change while a popup is open on the day (AC-23) ----
  await tapDay(D);
  await click("Show day");
  await waitFor(`location.pathname === "/day/${D}"`, "the day screen");
  world = { ...USUAL, starts: [S1, S2, S3, D, S4] };
  reads.length = 0;
  await js("history.back()");
  await waitFor(`document.querySelector("dialog[open]")`, "the popup again");
  await loaded(D, addDays(S4, -1));
  check("a start added on the popup's day: its new cycle is shown, popup still on it", (await title()) === `Cycle 4 | ${dmy(D)} to ${dmy(addDays(S4, -1))}` && (await popupTitle()) === longDate(D) && (await popupHas("Cycle 4 starts on this day.")), `${await title()} ${await popupTitle()}`);
  check("…the cycles read again, then only the new window's days", q(reads) === q(["cycles", `${D}..${addDays(S4, -1)}`]), q(reads));
  check("…and the address follows", (await address()) === `/?view=cycle&cycle=${D}&day=${D}`, await address());
  await click("Close");
  check("…and Close stays on that cycle", !(await popupOpen()) && (await address()) === `/?view=cycle&cycle=${D}`, await address());
  world = USUAL;
  await js(`document.dispatchEvent(new Event("visibilitychange"))`);
  await loaded(S3, addDays(S4, -1));
  check("the start deleted elsewhere, and the tab back in view: the cycle that day is in now", (await title()).startsWith("Cycle 3 |") && (await address()) === `/?view=cycle&cycle=${S3}`, `${await title()} ${await address()}`);

  // ---- the other histories (AC-20) ----
  world = { first: ago(40), starts: [ago(20)], unknown: false };
  await goto("/?view=cycle");
  await loaded(ago(20), TODAY);
  await pressIcon(PREVIOUS);
  await loaded(ago(40), ago(21));
  check("days before a known first start: \"Before cycle 1\", with no cycle day", (await title()) === `Before cycle 1 | ${dmy(ago(40))} to ${dmy(ago(21))}` && (await dayRow()).length === 0, `${await title()} ${q(await dayRow())}`);
  check("…and nothing earlier", (await disabled(PREVIOUS)) === true);
  world = { first: ago(20), starts: [ago(20)], unknown: false };
  await goto("/?view=cycle");
  await loaded(ago(20), TODAY);
  check("no entry before the first start: one page, both arrows off", (await title()).startsWith("Cycle 1 |") && (await disabled(PREVIOUS)) === true && (await disabled(NEXT)) === true, await title());
  world = { first: ago(9), starts: [], unknown: false };
  await goto("/?view=cycle");
  await loaded(ago(9), TODAY);
  check("no start at all: \"No cycle yet\"", (await title()) === `No cycle yet | ${dmy(ago(9))} to today` && (await dayRow()).length === 0, await title());
  world = { first: ago(9), starts: [], unknown: true };
  await goto("/?view=cycle");
  await loaded(ago(9), TODAY);
  check("…or the unknown-start cycle, if she said so", (await title()) === "Cycle ? (start unknown) | until today", await title());
  world = { first: null, starts: [], unknown: false };
  await goto("/?view=cycle");
  await loaded(TODAY, TODAY);
  check("a new account: today's column on empty paper", (await title()) === `No cycle yet | ${dmy(TODAY)} to today` && (await js(`document.querySelectorAll("[data-dot]").length`)) === 0 && (await disabled(PREVIOUS)) === true, await title());
  await js(`document.querySelector("h1").scrollIntoView()`);
  await screen("p-cycle-empty");

  // ---- over 90 days: in parts (AC-21) ----
  world = { first: ago(160), starts: [ago(160), ago(149)], unknown: false };
  await goto("/?view=cycle");
  await loaded(ago(89), TODAY);
  check("day 150: the latest 90 days first", (await title()) === `Cycle 2, days 61 to 150 | ${dmy(ago(89))} to today`, await title());
  await js(`document.querySelector("h1").scrollIntoView()`);
  await screen("p-cycle-part");
  await pressIcon(PREVIOUS);
  await loaded(ago(149), ago(90));
  check("…then days 1 to 60", (await title()) === `Cycle 2, days 1 to 60 | ${dmy(ago(149))} to ${dmy(ago(90))}` && (await address()) === `/?view=cycle&cycle=${ago(149)}`, `${await title()} ${await address()}`);
  await pressIcon(PREVIOUS);
  await loaded(ago(160), ago(150));
  check("…then the cycle before", (await title()) === `Cycle 1 | ${dmy(ago(160))} to ${dmy(ago(150))}`, await title());
  world = USUAL;

  // ---- reading and failing ----
  cyclesDelay = 1200;
  await S("Page.navigate", { url: BASE + "/?view=cycle" });
  await waitFor(HOME_GRAPH, "the graph");
  await sleep(200);
  check("while the cycles are read: \"Loading…\", the toggle in place, both arrows off", (await has("Loading…")) && (await viewShown()) === "Cycle" && (await disabled(PREVIOUS)) === true && (await disabled(NEXT)) === true);
  const top = () => js(`(() => { const s = document.querySelector("main section").getBoundingClientRect(); return [s.top + scrollY, s.height].map(Math.round).join(); })()`);
  const waiting = await top();
  await loaded(S4, TODAY);
  check("…and nothing jumps when they arrive", (await top()) === waiting, `${waiting} then ${await top()}`);
  cyclesDelay = 0;
  cyclesReply = "offline";
  reads.length = 0;
  await goto("/?view=cycle");
  await waitFor(`document.body.innerText.includes("Can't reach the server")`, "the offline line");
  check("no connection: said so, with a way to try again, and no days asked for", (await has("Can't reach the server. Check your connection and try again.")) && q(reads) === q(["cycles"]), q(reads));
  await view("Dates");
  await loaded(ago(13), TODAY);
  check("…Dates still works", (await address()) === "/" && !(await has("Can't reach the server")), await address());
  cyclesReply = null;
  await view("Cycle");
  await loaded(S4, TODAY);
  check("…and so does Cycle, once the server answers", (await title()).startsWith("Cycle 4 |"), await title());
  cyclesReply = { status: 500, body: apiError("internal") };
  await js(`document.dispatchEvent(new Event("visibilitychange"))`);
  await waitFor(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Try again")`, "the failure");
  cyclesReply = null;
  await click("Try again");
  await loaded(S4, TODAY);
  check("a failed second read: \"Try again\" brings the chart back", (await js(`document.querySelectorAll("[data-column]").length`)) === 5);
  rangeReply = "offline";
  await pressIcon(PREVIOUS);
  await waitFor(`document.body.innerText.includes("Can't reach the server")`, "the days' failure");
  check("the days failing: said so, under the cycle's own title", (await title()).startsWith("Cycle 3 |"), await title());
  rangeReply = null;
  await click("Try again");
  await loaded(S3, addDays(S4, -1));
  cyclesReply = { status: 409, body: apiError("not_onboarded") };
  meReply = { status: 200, body: { ...ONBOARDED, onboarded_at: null } };
  await js(`document.dispatchEvent(new Event("visibilitychange"))`);
  check("not onboarded after all: onboarding", await waitFor(`document.querySelector("h1")?.textContent === "Set up your chart"`, "onboarding"));
  cyclesReply = null;
  meReply = { status: 200, body: ONBOARDED };

  // ---- the controls' row, and a narrow phone ----
  for (const width of [390, 360]) {
    await S("Emulation.setDeviceMetricsOverride", { width, height: 780, deviceScaleFactor: 2, mobile: true });
    await goto("/?view=cycle");
    await loaded(S4, TODAY);
    check(`at ${width}px nothing is wider than the phone`, q(await js(`[innerWidth, document.documentElement.scrollWidth]`)) === q([width, width]), q(await js(`[innerWidth, document.documentElement.scrollWidth]`)));
    check(`…the toggle at the left of ⓘ, on one row, inside the margins`, await js(`(() => { const t = document.querySelector('[aria-label="Graph view"]').getBoundingClientRect(), i = document.querySelector('button[aria-label="What the marks mean"]').getBoundingClientRect();
      return Math.abs(t.left - 16) < 0.5 && Math.abs(i.right - ${width - 16}) < 0.5 && Math.abs((t.top + t.bottom) - (i.top + i.bottom)) < 1; })()`));
    await pressIcon("What the marks mean");
    check("…ⓘ opens the legend inside the phone", await js(`(() => { const l = document.getElementById(document.querySelector('button[aria-label="What the marks mean"]').getAttribute("aria-controls")); const b = l?.getBoundingClientRect(); return Boolean(b) && b.left >= 15.5 && b.right <= ${width - 15.5}; })()`));
    const onToggle = await js(`(() => { const b = [...document.querySelectorAll('[aria-label="Graph view"] label')][0].getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
    for (const type of ["mousePressed", "mouseReleased"]) await S("Input.dispatchMouseEvent", { type, ...onToggle, button: "left", clickCount: 1 });
    await loaded(ago(13), TODAY);
    check("…and a real tap on the toggle closes it and changes the view", !(await has("On the graph")) && (await viewShown()) === "Dates", await viewShown());
  }
  await goto(`/?view=cycle&cycle=${S3}`);
  await loaded(S3, addDays(S4, -1));
  await js(`document.querySelector("h1").scrollIntoView()`);
  await screen("p-cycle-360");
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
