// Browser check: the Cycles screen once, for real (Slice 8, PR 6). The test
// account logs in through the page and answers "I don't know" to the cycle
// question; its days are saved through the real API and its cycle starts
// through the day screen. The page meets the real GET /api/cycles from the
// unknown-start cycle alone until a known cycle completes (AC-12 to its
// end), then an earlier start renumbers the list and changes the
// statistics (AC-8). At each step the page's numbers are the server's.
// stats.mjs covers every other state with staged answers.
//
// Like cycle-real.mjs it needs an account with no rows at all, so `make
// browser-check` deletes the account's rows a third time before it. Run
// alone after another pass, it stops and says so.
//
// Against `make docker-run` with the default DB=local only: the identity
// is madam-dev's, the rows are local. Never against production.
//
//   node stats-real.mjs <folder for screenshots> [BASE]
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

// ---- the Cycles screen's own pieces ----
const address = () => js(`location.pathname + location.search`);
const path = () => js(`location.pathname`);
const dmy = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const longDate = (iso) => `${WEEKDAYS[new Date(iso + "T00:00:00Z").getUTCDay()]} ${dmy(iso)}`;
const between = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
const onCycles = `location.pathname === "/cycles" && document.querySelector("h1") && !document.body.innerText.includes("Loading…")`;
const sub = () => js(`document.querySelector("h1")?.nextElementSibling?.textContent ?? null`);
const stats = () => js(`[...document.querySelectorAll("dl > div")].map((d) => d.querySelector("dt").textContent + " " + d.querySelector("dd").textContent)`);
const note = () => js(`[...document.querySelectorAll("p")].find((p) => /based on|Not enough data/.test(p.textContent))?.textContent ?? null`);
const rows = () => js(`[...document.querySelectorAll("main ul li button")].map((b) => [...b.children].map((c) => c.textContent).join(" | "))`);
const barValues = () => js(`[...document.querySelectorAll("svg[data-bars] [data-value]")].map((e) => e.textContent)`);
const viewTitle = () => js(`(() => { const b = document.querySelector('button[aria-label="Previous cycle"]');
  const p = b?.parentElement.querySelector("p"); return p ? p.innerText.replace(/\\n+/g, " | ") : null; })()`);
const loaded = (from, to) => waitFor(`(() => { const c = [...document.querySelectorAll("[data-column]")]; return c.length === ${between(from, to) + 1} && c[0].dataset.date === "${from}"; })()`, `${from} to ${to}`);
const theSwitch = `document.querySelector('input[role="switch"]')`;
const entry = (hundredths) => ({ temperature: { hundredths, unit: "celsius" }, measured_at: "07:05", bleeding: "none", disturbances: [], symptoms: [] });
// The statistics as the screen shows them, from the server's answer.
const shown = (s) => s === null ? [] : [`Average ${Math.floor(s.average_tenths / 10)}.${s.average_tenths % 10}`, `Shortest ${s.shortest}`, `Longest ${s.longest}`, `Latest ${s.latest}`];
// From the graph, through the app bar.
async function openCycles() {
  await waitFor(HOME_GRAPH, "the graph");
  await click("Cycles");
  return waitFor(onCycles, "the Cycles screen");
}
// A cycle start marked on the day screen, on a day with no entry, as she
// would: the switch, then Save. The day screen returns to the graph.
async function markStart(date) {
  await goto(`/day/${date}`);
  await waitFor(`location.pathname === "/day/${date}" && ${theSwitch}`, "the day screen");
  await js(`${theSwitch}.click()`);
  await sleep(150);
  await click("Save entry");
  return waitFor(`location.pathname === "/" && ${HOME_GRAPH}`, "the graph after saving");
}
async function tapRow(name) {
  const at = await js(`(() => { const b = [...document.querySelectorAll("main ul li button")].find((b) => b.firstElementChild.textContent === ${q(name)});
    if (!b) throw new Error("no row " + ${q(name)}); b.scrollIntoView({ block: "center" }); const r = b.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  for (const type of ["mousePressed", "mouseReleased"]) await S("Input.dispatchMouseEvent", { type, ...at, button: "left", clickCount: 1 });
  await sleep(200);
}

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
  const [d40, d33, d31, d30, d25, d18, d16, d15, d9, d3, d2, d1] = await Promise.all([40, 33, 31, 30, 25, 18, 16, 15, 9, 3, 2, 1].map(ago));

  // ---- AC-12: "I don't know", and days with no start yet ----
  let saved = 0;
  for (const [date, hundredths] of [[d40, 3650], [d33, 3644], [d25, 3640], [d18, 3668], [d9, 3646], [d1, 3642]]) {
    const r = await api("PUT", `/api/days/${date}`, { entry: entry(hundredths) });
    if (r.status === 200) saved++; else console.log(`      ${date}: ${q(r)}`);
  }
  check("six entries saved through the real API", saved === 6, `${saved} of 6`);
  await goto("/");
  await openCycles();
  check("AC-12: the unknown-start cycle alone: its title, nothing under it", (await h1()) === "Cycle ? (start unknown)" && (await sub()) === null, `${await h1()} / ${await sub()}`);
  check("…no statistics: \"Not enough data yet\"", q(await stats()) === "[]" && (await note()) === "Not enough data yet. Stats appear once a cycle has ended.", `${q(await stats())} ${await note()}`);
  check("…one row, to today, and no bar chart", q(await rows()) === q(["Cycle ? | Start unknown, to today | Length unknown"]) && !(await js(`Boolean(document.querySelector("svg[data-bars]"))`)), q(await rows()));
  await screen("r-stats-unknown");

  // ---- AC-12: one known start, still ongoing ----
  await markStart(d30);
  await openCycles();
  check("AC-12: a start marked on the day screen: cycle 1, ongoing", (await h1()) === "Cycle 1, day 31" && (await sub()) === `Started ${longDate(d30)}.`, `${await h1()} / ${await sub()}`);
  check("…still \"Not enough data yet\", one bar, \"ongoing\"", (await note()).startsWith("Not enough data yet") && q(await barValues()) === q(["ongoing"]), `${await note()} ${q(await barValues())}`);
  check("…the days before it are the unknown-start cycle's", q(await rows()) === q([`Cycle 1 | ${dmy(d30)} to today | 31 days so far`, `Cycle ? | Start unknown, to ${dmy(d31)} | Length unknown`]), q(await rows()));

  // ---- AC-12 to its end: a known cycle completes ----
  await markStart(d2);
  await openCycles();
  const one = await api("GET", "/api/cycles");
  check("AC-12: a second start: cycle 1 completes, 28 days, and the server counts it", one.status === 200 && q(one.body.stats) === q({ count: 1, average_tenths: 280, shortest: 28, longest: 28, latest: 28 }), q(one.body.stats));
  check("…the screen shows the server's statistics", q(await stats()) === q(shown(one.body.stats)) && (await note()) === "In days, based on 1 completed cycle. The current cycle counts once it ends.", `${q(await stats())} ${await note()}`);
  check("…its title, bars and rows", (await h1()) === "Cycle 2, day 3" && q(await barValues()) === q(["28", "ongoing"]) && q(await rows()) === q([
    `Cycle 2 | ${dmy(d2)} to today | 3 days so far`,
    `Cycle 1 | ${dmy(d30)} to ${dmy(d3)} | 28 days`,
    `Cycle ? | Start unknown, to ${dmy(d31)} | Length unknown`]), `${await h1()} ${q(await barValues())} ${q(await rows())}`);

  // ---- AC-8: an earlier start, marked on the day screen ----
  await markStart(d15);
  await openCycles();
  const two = await api("GET", "/api/cycles");
  check("AC-8: a start between them: cycles of 15 and 13 days, the server's statistics change", two.status === 200 && q(two.body.stats) === q({ count: 2, average_tenths: 140, shortest: 13, longest: 15, latest: 13 }), q(two.body.stats));
  check("…the screen shows them", q(await stats()) === q(shown(two.body.stats)) && (await note()) === "In days, based on 2 completed cycles. The current cycle counts once it ends.", `${q(await stats())} ${await note()}`);
  check("…and the list is renumbered", (await h1()) === "Cycle 3, day 3" && q(await rows()) === q([
    `Cycle 3 | ${dmy(d2)} to today | 3 days so far`,
    `Cycle 2 | ${dmy(d15)} to ${dmy(d3)} | 13 days`,
    `Cycle 1 | ${dmy(d30)} to ${dmy(d16)} | 15 days`,
    `Cycle ? | Start unknown, to ${dmy(d31)} | Length unknown`]), `${await h1()} ${q(await rows())}`);
  await js(`window.scrollTo(0, 0)`);
  await screen("r-stats");

  // ---- AC-26 against the real server ----
  // The last save's toast may still float over the list: taps go through
  // it (design-brief.md §5), so nothing waits for it.
  await tapRow("Cycle 1");
  await loaded(d30, d16);
  check("AC-26: a row opens its cycle in Cycle view", (await address()) === `/?view=cycle&cycle=${d30}` && (await viewTitle()) === `Cycle 1 | ${dmy(d30)} to ${dmy(d16)}`, `${await address()} ${await viewTitle()}`);
  await js(`history.back()`);
  await waitFor(onCycles, "the Cycles screen again");
  check("…and Back returns to the Cycles screen", (await path()) === "/cycles" && (await h1()) === "Cycle 3, day 3", `${await path()} ${await h1()}`);
  await click("Graph");
  check("…and \"‹ Graph\" to the graph", await waitFor(HOME_GRAPH, "the graph") && (await path()) === "/", await address());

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
