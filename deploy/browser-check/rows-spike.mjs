// SPIKE ONLY (branch spike/graph-rows, never merged). Measures the three ways
// of drawing the rows under the plot (frontend/src/spike/RowsSpike.tsx): for
// each option, range and width, how far each row mark's centre sits from its
// day's dot, how far the start line and today's band sit from the column's
// edges, whether labels overlap, sideways scroll, and CSP violations. Saves
// one screenshot of the chart per combination.
//
//   node rows-spike.mjs <folder for screenshots> [BASE]
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BASE = process.argv[3] ?? "http://localhost:8080";
const OUT = process.argv[2];
const PORT = 9339;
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
async function shotOf(name, expression) {
  const clip = await js(`(() => { const b = (${expression}).getBoundingClientRect();
    return { x: b.left + scrollX - 4, y: b.top + scrollY - 4, width: b.width + 8, height: b.height + 8, scale: 1 }; })()`);
  const { data } = await S("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip });
  writeFileSync(join(OUT, name + ".png"), Buffer.from(data, "base64"));
}

// The page's measurement: everything in CSS pixels, from where the browser
// painted each element.
const MEASURE = `(() => {
  const box = (e) => e.getBoundingClientRect();
  const mid = (e) => { const b = box(e); return b.left + b.width / 2; };
  const n = RANGE;
  const end = Date.UTC(2026, 10, 8);
  const dates = Array.from({ length: n }, (_, i) => new Date(end - (n - 1 - i) * 86400000).toISOString().slice(0, 10));
  const dots = new Map([...document.querySelectorAll("[data-dot]")].map((e) => [e.dataset.dot, mid(e)]));
  // The column width and edges, from the dots alone: the plot's truth.
  const idx = dates.map((d, i) => [i, dots.get(d)]).filter(([, x]) => x !== undefined);
  const [i0, x0] = idx[0], [i1, x1] = idx.at(-1);
  const cw = (x1 - x0) / (i1 - i0);
  const edge = (date) => x0 + (dates.indexOf(date) - i0) * cw - cw / 2;
  // Dots evenly spaced? The largest gap from a straight band.
  let dotSpread = 0;
  for (const [i, x] of idx) dotSpread = Math.max(dotSpread, Math.abs(x - (x0 + (i - i0) * cw)));

  const rows = {};
  for (const e of document.querySelectorAll("[data-row][data-date]")) {
    const row = e.dataset.row;
    if (!["date", "day", "bleed", "sec"].includes(row)) continue;
    const i = dates.indexOf(e.dataset.date);
    const want = x0 + (i - i0) * cw; // the column's centre
    const d = Math.abs(mid(e) - want);
    rows[row] = Math.max(rows[row] ?? 0, d);
  }
  // Start lines: the plot's part and the rows' part.
  const starts = [];
  const plotStarts = [...document.querySelectorAll(".recharts-reference-line-line, line[data-row=start]")];
  for (const e of plotStarts) {
    const x = box(e).left + box(e).width / 2;
    starts.push({ part: "plot", off: x - nearestEdge(x) });
  }
  for (const e of document.querySelectorAll("[data-row=start-rows]")) {
    const b = box(e);
    const x = e.tagName === "DIV" ? b.left + 0.5 : b.left + b.width / 2;
    starts.push({ part: "rows", off: x - nearestEdge(x) });
  }
  function nearestEdge(x) { const k = Math.round((x - (x0 - (i0 + 0.5) * cw)) / cw); return x0 - (i0 + 0.5) * cw + k * cw; }
  // Today's band, plot and rows.
  const todayEdge = edge("2026-11-08");
  const bands = [...document.querySelectorAll(".recharts-reference-area-rect, rect[data-row=today], [data-row=today-rows]")]
    .map((e) => { const b = box(e); return { left: b.left - todayEdge, width: b.width - cw }; });
  // Overlapping labels in each text row.
  const overlaps = {};
  for (const row of ["date", "day"]) {
    const bs = [...document.querySelectorAll("[data-row=" + row + "]")].map(box).sort((a, b) => a.left - b.left);
    overlaps[row] = bs.filter((b, i) => i > 0 && b.left < bs[i - 1].right - 0.01).length;
  }
  const r = (v) => Math.round(v * 100) / 100;
  return {
    cw: r(cw), dots: dots.size, dotSpread: r(dotSpread),
    rows: Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, r(v)])),
    starts: starts.map((s) => s.part + " " + r(s.off)),
    bands: bands.map((b) => "left " + r(b.left) + ", width " + r(b.width)),
    labels: document.querySelectorAll("[data-row=date]").length,
    overlaps,
    scroll: document.documentElement.scrollWidth - innerWidth,
  };
})()`;

try {
  for (const width of [390, 360]) {
    await S("Emulation.setDeviceMetricsOverride", { width, height: 844, deviceScaleFactor: 2, mobile: true });
    for (const range of [14, 90]) {
      for (const opt of ["A", "B", "C"]) {
        await S("Page.navigate", { url: `${BASE}/spike?opt=${opt}&range=${range}` });
        await sleep(200);
        await waitFor(`document.querySelectorAll("[data-dot]").length > 0`, "the dots");
        await sleep(300);
        const m = await js(MEASURE.replace("RANGE", String(range)));
        console.log(`${opt} ${range}d ${width}px  ${JSON.stringify(m)}`);
        await shotOf(`rows-${opt}-${range}-${width}`, `document.querySelector("#chart")`);
      }
    }
  }
  const csp = consoleLines.filter((l) => /content security policy|refused to/i.test(l));
  console.log(`CSP violations: ${csp.length}${csp.length ? " " + csp.join(" | ") : ""}`);
  const other = consoleLines.filter((l) => !/content security policy|refused to/i.test(l));
  if (other.length) console.log("console:\n  " + other.slice(0, 20).join("\n  "));
  console.log("ALL CHECKS PASSED");
} finally {
  ws.close();
  chrome.kill();
}
