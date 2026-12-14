// Browser check: the graph once, for real (Slice 6, PR 8). The test
// account logs in through the page, its days are saved through the real
// API, and the graph draws what the real server answers: AC-3, AC-10,
// AC-13 and AC-15 end to end. A cycle start saved on the day screen
// renumbers the graph on the way back. It also times ten 90-day reads.
// graph.mjs covers every other state with staged answers.
//
// It needs the same test account as onboarding-real.mjs (README.md):
// MADAM_CHECK_EMAIL and MADAM_CHECK_PASSWORD. The password is typed into
// the page and never printed. If the account hasn't onboarded, this script
// onboards it through the API, so it runs alone as well. It clears the
// fourteen days it shows (today and the thirteen before it) of entries and
// cycle starts first. It touches nothing else of the account's.
//
// Against `make docker-run` with the default DB=local only: the identity
// is madam-dev's, the rows are local. Never against production.
//
//   node graph-real.mjs <folder for screenshots> [BASE]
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

// ---- the graph's own pieces ----
const path = () => js(`location.pathname`);
const address = () => js(`location.pathname + location.search`);
const dmy = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const later = (hhmm, minutes) => {
  const total = (Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5)) + minutes) % (24 * 60);
  return String(Math.floor(total / 60)).padStart(2, "0") + ":" + String(total % 60).padStart(2, "0");
};
const loaded = (n) => waitFor(`document.querySelectorAll("[data-column]").length === ${n}`, `${n} columns`);
const columnLabel = (date) => js(`document.querySelector('[data-column][data-date="${date}"]')?.getAttribute("aria-label") ?? null`);
const dayRow = (date) => js(`document.querySelector('[data-row="day"][data-date="${date}"]')?.textContent ?? ""`);
const ghosts = () => js(`[...document.querySelectorAll("[data-ghost]")].map((g) => g.dataset.ghost)`);
// The line's runs, and how many points each joins.
const runs = () => js(`[...document.querySelectorAll("path.recharts-line-curve")].map((p) => (p.getAttribute("d").match(/-?[0-9.]+/g) ?? []).length / 2)`);
async function tapDay(date) {
  const at = await js(`(() => { const c = document.querySelector('[data-column][data-date="${date}"]'); c.scrollIntoView({ block: "center" });
    const b = c.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * 0.4 }; })()`);
  for (const type of ["mousePressed", "mouseReleased"]) await S("Input.dispatchMouseEvent", { type, x: at.x, y: at.y, button: "left", clickCount: 1 });
  await sleep(200);
}
const theSwitch = `document.querySelector('input[role="switch"]')`;
const temperature = (hundredths) => ({ hundredths, unit: "celsius" });
const entry = (changes) => ({ bleeding: "none", disturbances: [], symptoms: [], ...changes });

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

  // ---- her fourteen days, cleared, then saved through the real API ----
  const days = [];
  for (let offset = -13; offset <= 0; offset++) days.push(await deviceDay(offset));
  const at = (offset) => days[13 + offset];
  const today = at(0);
  let cleared = 0;
  for (const date of days) {
    const gone = await api("DELETE", `/api/days/${date}/entry`);
    const unstarted = await api("PUT", `/api/days/${date}`, { cycle_start: false });
    if (gone.status === 204 && unstarted.status === 200) cleared++;
  }
  check("the fourteen days start with no entry and no start", cleared === days.length, `${cleared} of ${days.length}`);
  const fixed = (await api("GET", `/api/days/${today}`)).body?.fixed_time;
  check("…and the real server says her usual time", /^\d\d:\d\d$/.test(fixed ?? ""), q(fixed));
  // Questions the server may ask, answered in advance where one could
  // come: an entry with no temperature, and bleeding stopping after an
  // older entry this pass didn't write.
  const saves = [
    [-6, entry({ temperature: temperature(3640), measured_at: fixed }), ["bleeding_stopped"]],
    [-5, entry({ temperature: temperature(3645), measured_at: fixed, disturbances: ["alcohol"] }), ["bleeding_stopped"]],
    [-4, entry({ temperature: temperature(3642), measured_at: fixed }), ["bleeding_stopped"]],
    [-3, entry({ secretion_category: "sticky" }), ["no_temperature", "bleeding_stopped"]],
    [-2, entry({ temperature: temperature(3650), measured_at: later(fixed, 1) }), ["bleeding_stopped"]],
    [-1, entry({ temperature: temperature(3660), measured_at: later(fixed, 45) }), ["bleeding_stopped"]],
  ];
  let saved = 0;
  for (const [offset, e, confirmed] of saves) {
    const r = await api("PUT", `/api/days/${at(offset)}`, { entry: e, confirmed });
    if (r.status === 200) saved++; else console.log(`      ${at(offset)}: ${q(r)}`);
  }
  check("six entries saved through the real API", saved === saves.length, `${saved} of ${saves.length}`);

  // ---- what the real server answers for the window ----
  const range = await api("GET", `/api/days?from=${at(-13)}&to=${today}`);
  const byDate = Object.fromEntries((range.body?.days ?? []).map((d) => [d.date, d]));
  check("GET /api/days: 200, fourteen days, in order", range.status === 200 && range.body.days.length === 14 && range.body.days.every((d, i) => d.date === days[i]), q(range.status));
  const r2 = byDate[at(-2)]?.entry?.reading, r1 = byDate[at(-1)]?.entry?.reading;
  check("AC-3: a minute late is not adjusted: raw is what's drawn", r2?.adjusted === false && r2?.value === 3650 && r2?.timing === null, q(r2));
  check("45 minutes late is adjusted: late, 45, and a value below the raw 36.60", r1?.adjusted === true && r1?.timing === "late" && r1?.minutes_off === 45 && r1?.value < 3660, q(r1));
  check("the disturbed day says so, and the entry without a temperature has no reading",
    byDate[at(-5)]?.entry?.disturbed === true && byDate[at(-3)]?.entry !== null && byDate[at(-3)]?.entry?.reading === null, q([byDate[at(-5)]?.entry, byDate[at(-3)]?.entry]));

  // ---- and the graph draws exactly that ----
  await goto("/");
  await waitFor(HOME_GRAPH, "the graph");
  check("the graph shows the last fourteen days", await loaded(14));
  check("each column says the value the server plotted",
    (await columnLabel(at(-1))) === `${dmy(at(-1))}: ${(r1.value / 100).toFixed(2)} °C` && (await columnLabel(at(-2))) === `${dmy(at(-2))}: 36.50 °C`,
    `${await columnLabel(at(-1))} | ${await columnLabel(at(-2))}`);
  check("AC-10: the disturbed reading is a ring", await js(`document.querySelector('[data-dot="${at(-5)}"]')?.hasAttribute("data-ring")`));
  check("AC-13: the entry without a temperature has no dot", (await js(`Boolean(document.querySelector('[data-dot="${at(-3)}"]'))`)) === false && (await columnLabel(at(-3))) === `${dmy(at(-3))}: no reading`);
  check("AC-10 and AC-13: two runs, 2 + 2 points: over the ring, and stopped at the gap", q(await runs()) === q([2, 2]), q(await runs()));
  check("its secretion is still in the row under the gap", await js(`Boolean(document.querySelector('[data-row="secretion"][data-date="${at(-3)}"]'))`));
  check("no raw readings while the switch is off", (await ghosts()).length === 0);
  await js(`document.querySelector('button[aria-label="What the marks mean"]').click()`);
  await sleep(150);
  check("the legend says her own usual time", await has(`Reading, adjusted to ${fixed} when taken early or late`), await bodyText());
  await js(`[...document.querySelectorAll("label")].find((l) => l.textContent.trim() === "Show raw readings").click()`);
  await sleep(150);
  check("AC-15 and AC-3: raw readings show the 45-minute one only, not the minute-late one", q(await ghosts()) === q([at(-1)]), q(await ghosts()));
  await shot("r-graph");
  await js(`[...document.querySelectorAll("label")].find((l) => l.textContent.trim() === "Show raw readings").click()`);
  await S("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await S("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });

  // ---- the day popup shows what the real server sent ----
  const popupText = () => js(`document.querySelector("dialog[open]")?.innerText ?? ""`);
  const raw1 = "36.60 °C";
  await tapDay(at(-1));
  await waitFor(`document.querySelector("dialog[open]")`, "the popup");
  check("a tap opens the popup on that day, in the address", (await address()) === `/?day=${at(-1)}`, await address());
  check("…with the server's adjusted value, and the estimate from her own time",
    (await js(`document.querySelector("[data-popup-value]")?.textContent`)) === `${(r1.value / 100).toFixed(2)}°C` && (await popupText()).includes(`Estimate. Adjusted from ${raw1} to your usual time, ${fixed}.`),
    await popupText());
  check("…Measured, At and the 45 min late flag", (await popupText()).includes(`Measured\n${raw1}`) && (await popupText()).includes(`At\n${later(fixed, 45)}`) && (await popupText()).includes("Timing\n45 min late"), await popupText());
  for (let i = 0; i < 2; i++) {
    await js(`document.querySelector('dialog button[aria-label="Previous day"]').click()`);
    await sleep(200);
  }
  check("‹ twice: the entry without a temperature, its secretion kept",
    (await address()) === `/?day=${at(-3)}` && (await popupText()).includes("No temperature on this day.") && (await popupText()).includes("Secretion\nSticky"), await popupText());

  // ---- a start saved on the day screen renumbers the graph ----
  await js(`document.querySelector('dialog button[aria-label="Previous day"]').click()`);
  await sleep(200);
  await click("Show day");
  await waitFor(`location.pathname === "/day/${at(-4)}" && document.querySelector('input[role="switch"]')`, "the day screen");
  check("\"Show day\" opens that day", (await path()) === `/day/${at(-4)}`, await path());
  await js(`${theSwitch}.click()`);
  await sleep(150);
  await click("Save entry");
  await waitFor(`location.pathname === "/" && document.querySelectorAll("[data-column]").length === 14 && document.querySelector('[data-start="${at(-4)}"]') && document.querySelector("dialog[open]")`, "the graph with the new start");
  check("saved: back on the graph, the popup open on the day", (await address()) === `/?day=${at(-4)}`, await address());
  check("…which says the cycle starts there", /Cycle \d+ starts on this day\./.test(await popupText()) && (await popupText()).includes(", day 1"), await popupText());
  await click("Close");
  check("Close: the plain graph", (await address()) === "/" && !(await js(`Boolean(document.querySelector("dialog[open]"))`)), await address());
  check("…which draws the new start", await js(`Boolean(document.querySelector('[data-start="${at(-4)}"]'))`));
  check("…and renumbers the days after it: 1 to 5", q([await dayRow(at(-4)), await dayRow(at(-3)), await dayRow(at(-1)), await dayRow(today)]) === q(["1", "2", "4", "5"]),
    q([await dayRow(at(-4)), await dayRow(at(-3)), await dayRow(at(-1)), await dayRow(today)]));
  const todayCycle = (await api("GET", `/api/days/${today}`)).body?.cycle?.day;
  check(`the line under the title says the same: cycle ${todayCycle?.number}, day 5`, await has(`Cycle ${todayCycle?.number}, day 5. Nothing logged yet today.`), await bodyText());

  // ---- the real server's refusals ----
  const tooLong = await api("GET", `/api/days?from=${await deviceDay(-90)}&to=${today}`);
  check("91 days: 422 range_too_long, about to", tooLong.status === 422 && tooLong.body?.error?.code === "range_too_long" && tooLong.body?.error?.field === "to", q(tooLong));
  const reversed = await api("GET", `/api/days?from=${today}&to=${at(-1)}`);
  check("reversed: 422 range_reversed", reversed.status === 422 && reversed.body?.error?.code === "range_reversed", q(reversed));
  const future = await api("GET", `/api/days?from=${today}&to=${await deviceDay(3)}`);
  check("an end three days ahead: 422 date_in_future, about to", future.status === 422 && future.body?.error?.code === "date_in_future" && future.body?.error?.field === "to", q(future));

  // ---- how long 90 days take: ten reads after one to warm up ----
  const from90 = await deviceDay(-89);
  const times = await js(`(async () => {
    const token = JSON.parse(localStorage.getItem("madam.auth")).access_token; const t = [];
    for (let i = 0; i < 11; i++) { const s = performance.now();
      const r = await fetch(${q(`/api/days?from=${from90}&to=${today}`)}, { cache: "no-store", headers: { Authorization: "Bearer " + token } });
      const b = await r.json(); if (r.status !== 200 || b.days.length !== 90) return null; t.push(performance.now() - s); }
    return t.slice(1).sort((x, y) => x - y); })()`);
  check("90 days answered 200, ninety days, eleven times in a row", Array.isArray(times));
  if (times) console.log(`      GET /api/days, 90 days, 10 times: median ${((times[4] + times[5]) / 2).toFixed(1)} ms, ${times[0].toFixed(1)}–${times[9].toFixed(1)} ms (this image, this database)`);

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
