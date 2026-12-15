// Browser check: the Cycles screen (Slice 8), as a person on a phone would
// use it. See README.md in this folder, and cycle.mjs, whose staged server
// this copies, GET /api/cycles' statistics included.
//
// Nothing here reaches our API's data: it proves what the page does with
// the server's answers (AC-24 to AC-26, AC-12 and AC-8 on the screen).
// That the page and the server agree is stats-real.mjs.
//
//   node stats.mjs <folder for screenshots> [BASE]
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
  const cycles = starts.map((start, i) => ({ number: i + 1, start, end: i + 1 < starts.length ? addDays(starts[i + 1], -1) : null, length: i + 1 < starts.length ? between(start, starts[i + 1]) : null }));
  // fam.Cycles.Stats: completed cycles only, the average in tenths, half-up.
  const lengths = cycles.filter((c) => c.length !== null).map((c) => c.length);
  const sum = lengths.reduce((a, b) => a + b, 0);
  const stats = lengths.length === 0 ? null : { count: lengths.length, average_tenths: Math.floor((20 * sum + lengths.length) / (2 * lengths.length)),
    shortest: Math.min(...lengths), longest: Math.max(...lengths), latest: lengths.at(-1) };
  return { before, cycles, stats };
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

// ---- the Cycles screen's own helpers ----
const address = () => js(`location.pathname + location.search`);
const h1 = () => js(`document.querySelector("h1")?.textContent ?? ""`);
const sub = () => js(`document.querySelector("h1")?.nextElementSibling?.textContent ?? null`);
const onCycles = `location.pathname === "/cycles" && document.querySelector("h1") && !document.body.innerText.includes("Loading…")`;
// The four statistics as "Name value", in order; [] when there are none.
const stats = () => js(`[...document.querySelectorAll("dl > div")].map((d) => d.querySelector("dt").textContent + " " + d.querySelector("dd").textContent)`);
const note = () => js(`[...document.querySelectorAll("p")].find((p) => /based on|Not enough data/.test(p.textContent))?.textContent ?? null`);
// Each row of the list as "name | dates | length".
const rows = () => js(`[...document.querySelectorAll("main ul li button")].map((b) => [...b.children].map((c) => c.textContent).join(" | "))`);
const barValues = () => js(`[...document.querySelectorAll("svg[data-bars] [data-value]")].map((e) => e.textContent)`);
const bars = () => js(`Number(document.querySelector("svg[data-bars]")?.dataset.bars ?? 0)`);
const statColumns = () => js(`getComputedStyle(document.querySelector("dl")).gridTemplateColumns.split(" ").length`);
async function tapRow(name) {
  const at = await js(`(() => { const b = [...document.querySelectorAll("main ul li button")].find((b) => b.firstElementChild.textContent === ${q(name)});
    if (!b) throw new Error("no row " + ${q(name)}); b.scrollIntoView({ block: "center" }); const r = b.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  for (const type of ["mousePressed", "mouseReleased"]) await S("Input.dispatchMouseEvent", { type, ...at, button: "left", clickCount: 1 });
  await sleep(200);
}
const viewTitle = () => js(`(() => { const b = document.querySelector('button[aria-label="Previous cycle"]');
  const p = b?.parentElement.querySelector("p"); return p ? p.innerText.replace(/\\n+/g, " | ") : null; })()`);
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const longDate = (iso) => `${WEEKDAYS[new Date(iso + "T00:00:00Z").getUTCDay()]} ${dmy(iso)}`;
async function back() {
  await js(`history.back()`);
  await sleep(300);
}

try {
  await goto(DOORWAY);
  await js(`localStorage.setItem("madam.auth", ${q(JSON.stringify(fakeSession))})`);
  TODAY = await deviceDay(0);
  const ago = (n) => addDays(TODAY, -n);
  // "I don't know", then completed cycles of 28, 30 and 27 days (AC-24, the
  // vectors A1–A4), and today is day 5 of cycle 4.
  const FIRST = ago(110), S1 = ago(89), S2 = ago(61), S3 = ago(31), S4 = ago(4);
  world = { first: FIRST, starts: [S1, S2, S3, S4], unknown: true };

  // ---- from the graph to the screen ----
  await goto("/?days=30");
  await waitFor(HOME_GRAPH, "the graph");
  check("the home screen's app bar has Cycles, then Settings",
    (await js(`[...document.querySelectorAll('nav[aria-label="Main"] button')].map((b) => b.textContent).join()`)) === "Cycles,Settings");
  reads.length = 0;
  await click("Cycles");
  await waitFor(onCycles, "the Cycles screen");
  check("Cycles opens /cycles, reading the cycles once", (await path()) === "/cycles" && q(reads) === q(["cycles"]), `${await path()} ${q(reads)}`);
  check("the title: the current cycle and its day, from the device's date", (await h1()) === "Cycle 4, day 5" && (await sub()) === `Started ${longDate(S4)}.`, `${await h1()} / ${await sub()}`);
  check("AC-24: the four statistics, in the design's order", q(await stats()) === q(["Average 28.3", "Shortest 27", "Longest 30", "Latest 27"]), q(await stats()));
  check("AC-24: the note, once", (await note()) === "In days, based on 3 completed cycles. The current cycle counts once it ends.", await note());
  check("AC-25: a bar per known cycle, oldest first, the current one \"ongoing\"", (await bars()) === 4 && q(await barValues()) === q(["28", "30", "27", "ongoing"]), q(await barValues()));
  check("the list: newest first, the unknown-start cycle last", q(await rows()) === q([
    `Cycle 4 | ${dmy(S4)} to today | 5 days so far`,
    `Cycle 3 | ${dmy(S3)} to ${dmy(addDays(S4, -1))} | 27 days`,
    `Cycle 2 | ${dmy(S2)} to ${dmy(addDays(S3, -1))} | 30 days`,
    `Cycle 1 | ${dmy(S1)} to ${dmy(addDays(S2, -1))} | 28 days`,
    `Cycle ? | Start unknown, to ${dmy(addDays(S1, -1))} | Length unknown`]), q(await rows()));
  check("four statistics in a row at 390px", (await statColumns()) === 4, String(await statColumns()));
  check("nothing wider than the phone", (await js(`document.documentElement.scrollWidth`)) <= 390);
  await js(`window.scrollTo(0, 0)`);
  await screen("p-cycles");
  await js(`window.scrollTo(0, document.body.scrollHeight)`);
  await screen("p-cycles-list");

  // ---- AC-26: a row opens its cycle, and Back returns ----
  await tapRow("Cycle 2");
  await waitFor(`location.search.includes("view=cycle")`, "Cycle view");
  await waitFor(`document.querySelectorAll("[data-column]").length === ${between(S2, S3)}`, "cycle 2's days");
  check("AC-26: a row opens that cycle in Cycle view, named by its start", (await address()) === `/?view=cycle&cycle=${S2}` && (await viewTitle()) === `Cycle 2 | ${dmy(S2)} to ${dmy(addDays(S3, -1))}`, `${await address()} ${await viewTitle()}`);
  check("…at the top of the page", (await js(`scrollY`)) === 0, String(await js(`scrollY`)));
  await back();
  await waitFor(onCycles, "the Cycles screen again");
  check("AC-26: the phone's Back returns to the Cycles screen", (await path()) === "/cycles" && (await h1()) === "Cycle 4, day 5", `${await path()} ${await h1()}`);
  await click("Graph");
  await waitFor(HOME_GRAPH, "the graph");
  check("AC-26: \"‹ Graph\" returns to the graph as she left it", (await address()) === "/?days=30", await address());

  await goto("/cycles");
  await waitFor(onCycles, "the Cycles screen");
  await tapRow("Cycle 4");
  await waitFor(`location.search.includes("view=cycle")`, "Cycle view");
  check("the current cycle's row opens Cycle view on the current cycle", (await address()) === "/?view=cycle", await address());
  await back();
  await waitFor(onCycles, "the Cycles screen again");
  await tapRow("Cycle ?");
  await waitFor(`document.querySelectorAll("[data-column]").length > 0 && location.search.includes("view=cycle")`, "Cycle view");
  check("the unknown-start cycle's row opens its page", (await address()) === `/?view=cycle&cycle=${FIRST}` && (await viewTitle()) === `Cycle ? (start unknown) | until ${dmy(addDays(S1, -1))}`, `${await address()} ${await viewTitle()}`);

  // ---- AC-8: an earlier start changes the statistics (A9) ----
  world = { first: "2026-03-01", starts: ["2026-03-01", "2026-04-01", "2026-05-01"], unknown: false };
  await goto("/cycles");
  await waitFor(onCycles, "the Cycles screen");
  check("A9a: before", q(await stats()) === q(["Average 30.5", "Shortest 30", "Longest 31", "Latest 30"]) && (await note()).includes("based on 2 completed cycles"), q(await stats()));
  check("…a current cycle over 49 days is cut, and written \"ongoing\"", (await js(`document.querySelectorAll("svg[data-bars] [data-break]").length`)) === 1 && (await barValues()).at(-1) === "ongoing");
  world = { ...world, starts: ["2026-03-01", "2026-04-01", "2026-04-20", "2026-05-01"] };
  reads.length = 0;
  await js(`document.dispatchEvent(new Event("visibilitychange"))`);
  await waitFor(`document.querySelector("dl")?.textContent.includes("20.3")`, "the new statistics");
  check("AC-8, A9b: 20 April marked, and the tab back in view: the statistics change", q(await stats()) === q(["Average 20.3", "Shortest 11", "Longest 31", "Latest 11"])
    && (await note()).includes("based on 3 completed cycles") && q(reads) === q(["cycles"]), `${q(await stats())} ${q(reads)}`);
  check("…and the list is renumbered", (await rows())[1] === `Cycle 3 | ${dmy("2026-04-20")} to ${dmy("2026-04-30")} | 11 days`, (await rows())[1]);

  // ---- AC-12: "I don't know", until a known cycle completes ----
  world = { first: ago(20), starts: [], unknown: true };
  await goto("/cycles");
  await waitFor(onCycles, "the Cycles screen");
  check("AC-12: only the unknown-start cycle: nothing under the title, \"Not enough data yet\", no numbers", (await h1()) === "Cycle ? (start unknown)" && (await sub()) === null
    && q(await stats()) === "[]" && (await note()) === "Not enough data yet. Stats appear once a cycle has ended.", `${await h1()} ${q(await stats())} ${await note()}`);
  check("…its row \"to today\", and no bar chart", q(await rows()) === q(["Cycle ? | Start unknown, to today | Length unknown"]) && (await bars()) === 0, q(await rows()));
  await screen("p-cycles-unknown");
  world = { ...world, starts: [ago(6)] };
  await goto("/cycles");
  await waitFor(onCycles, "the Cycles screen");
  check("AC-12: one known start, still ongoing: still not enough data", (await h1()) === "Cycle 1, day 7" && (await note()).startsWith("Not enough data yet") && (await bars()) === 1, `${await h1()} ${await note()}`);
  world = { ...world, starts: [ago(34), ago(6)] };
  await goto("/cycles");
  await waitFor(onCycles, "the Cycles screen");
  check("AC-12: once a known cycle completes, the statistics, based on 1", q(await stats()) === q(["Average 28.0", "Shortest 28", "Longest 28", "Latest 28"])
    && (await note()) === "In days, based on 1 completed cycle. The current cycle counts once it ends.", `${q(await stats())} ${await note()}`);

  // ---- no cycle at all, and days before a known start ----
  world = { first: ago(10), starts: [], unknown: false };
  await goto("/cycles");
  await waitFor(onCycles, "the Cycles screen");
  check("no cycle at all: \"No cycle yet\", and no \"Every cycle\"", (await h1()) === "No cycle yet" && !(await has("Every cycle")) && (await note()).startsWith("Not enough data yet"), `${await h1()}`);
  await screen("p-cycles-none");
  world = { first: ago(40), starts: [ago(30), ago(2)], unknown: false };
  await goto("/cycles");
  await waitFor(onCycles, "the Cycles screen");
  check("days before a known first start are not a row", q(await rows()) === q([`Cycle 2 | ${dmy(ago(2))} to today | 3 days so far`, `Cycle 1 | ${dmy(ago(30))} to ${dmy(ago(3))} | 28 days`]), q(await rows()));

  // ---- a failed read, and the way back from it ----
  cyclesReply = "offline";
  await S("Page.navigate", { url: BASE + "/cycles" });
  await waitFor(`document.body.innerText.includes("Try again")`, "the failure");
  check("offline: the screen says so, with Try again", await hasButton("Try again"));
  cyclesReply = null;
  await click("Try again");
  await waitFor(onCycles, "the Cycles screen");
  check("…and Try again reads it", (await h1()) === "Cycle 2, day 3", await h1());

  // ---- 360px: the statistics two by two ----
  world = { first: FIRST, starts: [S1, S2, S3, S4], unknown: true };
  await S("Emulation.setDeviceMetricsOverride", { width: 360, height: 780, deviceScaleFactor: 2, mobile: true });
  await goto("/cycles");
  await waitFor(onCycles, "the Cycles screen");
  check("at 360px the statistics are two by two", (await statColumns()) === 2, String(await statColumns()));
  check("…and nothing is wider than the phone", (await js(`document.documentElement.scrollWidth`)) <= 360, String(await js(`document.documentElement.scrollWidth`)));
  await screen("p-cycles-360");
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
