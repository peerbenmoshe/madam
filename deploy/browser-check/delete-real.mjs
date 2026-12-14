// Browser check: deleting an account, for real (Slice 9, PR 13). Run by
// delete-real.sh, which makes a throwaway @example.com account with the
// admin API, gives it rows through our API, counts them in the local
// database, and passes its address and password here; afterwards it
// checks from the shell that no row of it is left and that its login is
// gone from madam-dev.
//
// Here: it logs in through the page and sees what delete-real.sh saved.
// Then Settings → Delete account → Delete everything (AC-29): the log-in
// screen with "Account deleted" and no session; the token it held can't
// read or create the account again; and its address and password no
// longer log in.
//
// It refuses any account but a throwaway: the address must end in
// @example.com and must not be the test account's (MADAM_CHECK_EMAIL), so
// it can't delete the login the other real passes use.
//
// Against `make docker-run` with the default DB=local only: the identity
// is madam-dev's, the rows are local. Never against production.
//
//   node delete-real.mjs <folder for screenshots> [BASE]
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BASE = process.argv[3] ?? "http://localhost:8080";
const OUT = process.argv[2];
const PORT = 9333;
const EMAIL = process.env.MADAM_DELETE_EMAIL;
const PASSWORD = process.env.MADAM_DELETE_PASSWORD;
if (!EMAIL || !PASSWORD) {
  console.log("STOPPED: MADAM_DELETE_EMAIL and MADAM_DELETE_PASSWORD are not set: run it through delete-real.sh (README.md)");
  console.log("1 CHECK(S) FAILED");
  process.exit(1);
}
if (!EMAIL.endsWith("@example.com") || EMAIL === process.env.MADAM_CHECK_EMAIL) {
  console.log("STOPPED: this deletes the account it logs in as, so it takes only a throwaway @example.com address, never the test account");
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

const onSettings = `document.querySelector("h1")?.textContent === "Settings" && document.body.innerText.includes("Measurement time")`;
const toast = () => js(`document.querySelector('[role="status"]')?.textContent ?? null`);
const session = () => js(`localStorage.getItem("madam.auth")`);
// A call to our API with a token given here, not the page's: the one it
// held before the deletion.
const apiWith = (token, method, path, body) => js(`(async () => {
  const res = await fetch(${q(path)}, { method: ${q(method)}, cache: "no-store",
    headers: { Authorization: "Bearer " + ${q(token)}${body === undefined ? "" : `, "Content-Type": "application/json"`} }${body === undefined ? "" : `, body: ${q(JSON.stringify(body))}`} });
  return { status: res.status, body: await res.json().catch(() => null) };
})()`);
// Log in through the page, then wait for what should follow: a wrong
// password leaves the heading as it is, so the heading alone can't say
// that Supabase has answered.
async function logIn(then, what) {
  await type("Email", EMAIL);
  await type("Password", PASSWORD);
  await click("Log in");
  return waitFor(then, what);
}

try {
  // ---- log in as the throwaway, and give it a row in every table ----
  await goto("/");
  check("signed out: Log in", (await h1()) === "Log in", await h1());
  await logIn(`${HOME_GRAPH} || document.body.innerText.includes("Wrong email or password.")`, "the graph");
  if (!(await onHome())) {
    throw new Error(`the throwaway account did not reach the graph (${await h1()}): run this through delete-real.sh, which onboards it first, against a server using madam-dev`);
  }
  // delete-real.sh's rows, as the page reads them (dates fixed in the
  // past: WSL's clock and Windows' time zone may disagree on "yesterday").
  const range = await api("GET", "/api/days?from=2026-11-01&to=2026-11-10");
  const times = await api("GET", "/api/measurement-times");
  check("logged in: the page sees the start, the entry and two times that delete-real.sh saved",
    range.body?.days?.[0]?.is_start === true && range.body?.days?.at(-1)?.entry?.reading?.raw === 3662 && times.body?.periods?.length === 2,
    q([range.status, times.status, times.body?.periods?.length]));
  const heldToken = JSON.parse(await session()).access_token;

  // ---- AC-29: delete it through Settings ----
  await goto("/settings");
  await waitFor(onSettings, "the Settings screen");
  await click("Delete account");
  await click("Delete everything");
  check("AC-29: Delete everything ends on Log in", await waitFor(`document.querySelector("h1")?.textContent === "Log in"`, "Log in after the deletion", 30000), await h1());
  check("…with the toast Account deleted, and no session left", (await toast()) === "Account deleted" && (await session()) === null, `${await toast()} ${await session()}`);
  await screen("r-delete-done");

  // ---- the token it held, and its address and password ----
  const me = await apiWith(heldToken, "GET", "/api/me");
  check("the token it held can't read the account: 401", me.status === 401, q(me));
  const again = await apiWith(heldToken, "POST", "/api/onboarding", { cycle_start_unknown: true, measurement_time: "07:00" });
  check("…nor create it again: 401", again.status === 401, q(again));
  await goto("/");
  await logIn(`document.body.innerText.includes("Wrong email or password.") || document.querySelector("h1")?.textContent !== "Log in"`, "the refusal");
  check("its address and password no longer log in: Wrong email or password.",
    (await h1()) === "Log in" && (await has("Wrong email or password.")) && (await session()) === null, `${await h1()} ${await bodyText()}`);
} catch (error) {
  failed++;
  console.log("STOPPED: " + error.message);
}

const csp = consoleLines.filter((l) => /content security policy|refused to/i.test(l));
check("no Content-Security-Policy violation on any screen", csp.length === 0, csp.join(" | "));
console.log(failed === 0 ? "ALL CHECKS PASSED" : `${failed} CHECK(S) FAILED`);
ws.close(); chrome.kill();
process.exit(failed === 0 ? 0 : 1);
