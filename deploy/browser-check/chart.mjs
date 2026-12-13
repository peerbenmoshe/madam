// Browser check: the graph on /design, with the gallery's made-up days
// (Slice 6, PR 7). Staged: it signs in to nothing and saves nothing. It
// measures where the browser painted each mark, in CSS pixels, at 390 and
// 360 px wide and at 7, 14, 30 and 90 days: every row mark and dot centred
// in its column, the line through the dots, start lines on a column's left
// edge, today's shading on today's column, no labels overlapping, nothing
// wider than the phone. Then the line's runs (AC-10, AC-13, E6, E18), the
// raw readings and the legend (AC-15, AC-3), the markers for readings off
// the scale, taps, the keyboard, and a colour audit: every fill and stroke
// is one of the design's tokens. Last, Cycle view's fourteen columns at
// least, and its three-digit days (Slice 7): cycles of 1, 3, 28, 60 and
// 150 days.
//
//   node chart.mjs <folder for screenshots> [BASE]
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
async function goto(path) {
  await S("Page.navigate", { url: BASE + path });
  await sleep(150);
  await waitFor(settled, `page ${path}`);
}
const q = JSON.stringify;
async function type(label, text) {
  await js(`(() => { const l = [...document.querySelectorAll("label")].find((l) => l.textContent.trim() === ${q(label)});
    if (!l) throw new Error("no field labelled " + ${q(label)}); const i = document.getElementById(l.htmlFor); i.focus(); i.select(); })()`);
  await S("Input.insertText", { text });
}
async function click(text) {
  await js(`(() => { const b = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === ${q(text)});
    if (!b) throw new Error("no button " + ${q(text)}); b.click(); })()`);
  await sleep(150);
}
const bodyText = () => js(`document.body.innerText`);
const path = () => js(`location.pathname`);
const h1 = () => js(`document.querySelector("h1")?.textContent ?? ""`);
let failed = 0;
function check(name, ok, detail = "") {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : "\n        got: " + detail}`);
}
const has = async (s) => (await bodyText()).includes(s);

// Which address each failed load was, so the favicon's known 404 can be
// told apart from anything the chart asks for.
const failedLoads = [];
ws.addEventListener("message", (m) => {
  const msg = JSON.parse(m.data);
  if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") failedLoads.push(msg.params.entry.url ?? "");
});

// ---- the gallery's Graph section ----

const SECTION = `[...document.querySelectorAll("h2")].find((h) => h.textContent === "Graph").parentElement`;
const CYCLE_SECTION = `[...document.querySelectorAll("h2")].find((h) => h.textContent === "Cycle view").parentElement`;
async function showDays(n, section = SECTION, columns = n) {
  await js(`[...(${section}).querySelectorAll('[role="radiogroup"] label')].find((l) => l.textContent.trim() === "${n}").click()`);
  await waitFor(`(${section}).querySelectorAll("[data-column]").length === ${columns}`, `${columns} columns`);
  await sleep(100);
}
async function key(name, code, keyCode) {
  await S("Input.dispatchKeyEvent", { type: "keyDown", key: name, code, windowsVirtualKeyCode: keyCode });
  await S("Input.dispatchKeyEvent", { type: "keyUp", key: name, code, windowsVirtualKeyCode: keyCode });
  await sleep(100);
}
// A real tap where a finger would land: on the column of `date`, at `part`
// of its height (0 is the plot's top, 1 the secretion row's bottom). The
// browser decides what is under that point, so a mark drawn over the tap
// target would catch it and fail the check.
async function tap(date, part) {
  const at = await js(`(() => { const c = (${SECTION}).querySelector('[data-column][data-date="${date}"]');
    c.scrollIntoView({ block: "center" }); const b = c.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height * ${part} }; })()`);
  for (const type of ["mousePressed", "mouseReleased"]) {
    await S("Input.dispatchMouseEvent", { type, x: at.x, y: at.y, button: "left", clickCount: 1 });
  }
  await sleep(150);
}
// A picture of one element, scrolled into view first. Far down this long
// page, a capture beyond the viewport painted the 90-day chart squeezed
// into half its width while the DOM had it at full width (measured; the
// cause is unknown), so the chart is never shot that way.
async function shotInView(name, expression) {
  await js(`(${expression}).scrollIntoView({ block: "start" })`);
  await sleep(150);
  const clip = await js(`(() => { const b = (${expression}).getBoundingClientRect();
    return { x: b.left + scrollX, y: b.top + scrollY, width: b.width, height: Math.min(b.height, innerHeight), scale: 1 }; })()`);
  const { data } = await S("Page.captureScreenshot", { format: "png", clip });
  writeFileSync(join(OUT, name + ".png"), Buffer.from(data, "base64"));
}
const CHART = `(${SECTION}).querySelector(".bg-sheet")`;
const LEGEND = `(${SECTION}).lastElementChild`;
const selected = () => js(`(${SECTION}).querySelector("[data-selected]")?.dataset.selected ?? null`);
const dotRadius = (date) => js(`Number((${SECTION}).querySelector('[data-dot="${date}"]')?.getAttribute("r"))`);

// Everything measured in one go. A column's edges come from its tap
// target; every other mark is compared with them.
const measure = (section) => `(() => {
  const root = ${section};
  const svg = root.querySelector("svg.recharts-surface");
  const s = svg.getBoundingClientRect();
  const box = (e) => e.getBoundingClientRect();
  const mid = (e) => { const b = box(e); return b.left + b.width / 2; };
  const cols = new Map([...root.querySelectorAll("[data-column]")].map((c) => [c.dataset.date, box(c)]));
  const list = [...cols.values()];
  const centre = (date) => { const b = cols.get(date); return b.left + b.width / 2; };
  let seams = 0;
  for (let i = 1; i < list.length; i++) seams = Math.max(seams, Math.abs(list[i].left - list[i - 1].right));
  let dots = 0;
  const dotAt = [];
  for (const d of root.querySelectorAll("[data-dot]")) {
    dots = Math.max(dots, Math.abs(mid(d) - centre(d.dataset.dot)));
    dotAt.push([mid(d), box(d).top + box(d).height / 2]);
  }
  // A reading off the scale: an arrowhead whose tip is on the plot's edge,
  // where its run of the line ends. The plot's top is the columns' top;
  // its bottom is 4 rows of 21px and a gap of 8px above their bottom.
  const anyColumn = list[0];
  const plotTop = anyColumn.top, plotBottom = anyColumn.bottom - 4 * 21 - 8;
  const markers = [];
  for (const g of root.querySelectorAll("[data-marker]")) {
    const b = box(g.querySelector("path"));
    const above = g.dataset.off === "above";
    const tip = above ? b.top : b.bottom;
    dots = Math.max(dots, Math.abs(mid(g.querySelector("path")) - centre(g.dataset.marker)));
    dotAt.push([mid(g.querySelector("path")), tip]);
    const text = g.querySelector("text");
    const t = text && box(text);
    markers.push({ date: g.dataset.marker, off: g.dataset.off, ring: g.dataset.ring !== undefined,
      tipOff: Math.round(Math.abs(tip - (above ? plotTop : plotBottom)) * 100) / 100,
      value: text ? text.textContent : null,
      inside: !t || (t.top >= plotTop && t.bottom <= plotBottom) });
  }
  const rows = {};
  // No label passes the phone's edge: one that would, in a narrow last
  // column, is moved left instead, so it is off its column's centre.
  let labelsEnd = 0;
  const phone = document.querySelector("main").getBoundingClientRect().right;
  for (const e of root.querySelectorAll("[data-row][data-date]")) {
    if (e.tagName === "text") {
      labelsEnd = Math.max(labelsEnd, box(e).right);
      if (centre(e.dataset.date) + box(e).width / 2 > phone - 1) continue;
    }
    rows[e.dataset.row] = Math.max(rows[e.dataset.row] ?? 0, Math.abs(mid(e) - centre(e.dataset.date)));
  }
  // The line: every vertex of every run is the centre of a dot.
  const paths = [...svg.querySelectorAll("path.recharts-line-curve")];
  let vertices = 0, offDot = 0;
  for (const p of paths) {
    const nums = (p.getAttribute("d").match(/-?[0-9.]+/g) ?? []).map(Number);
    for (let i = 0; i < nums.length; i += 2) {
      vertices++;
      const x = s.left + nums[i], y = s.top + nums[i + 1];
      offDot = Math.max(offDot, Math.min(...dotAt.map(([dx, dy]) => Math.hypot(dx - x, dy - y))));
    }
  }
  const starts = [...root.querySelectorAll("[data-start]")].map((g) => {
    const l = g.querySelector("line"); return Math.abs(mid(l) - cols.get(g.dataset.start).left);
  });
  const today = root.querySelector("rect.fill-blush");
  const t = today && box(today), tc = today && cols.get("2026-11-08");
  const overlaps = {};
  for (const row of ["date", "day"]) {
    const bs = [...root.querySelectorAll("[data-row=" + row + "]")].map(box).sort((a, b) => a.left - b.left);
    overlaps[row] = bs.filter((b, i) => i > 0 && b.left < bs[i - 1].right - 0.01).length;
  }
  const ys = [...svg.querySelectorAll(".recharts-cartesian-axis-tick-value")].map(box).sort((a, b) => a.top - b.top);
  overlaps.temperature = ys.filter((b, i) => i > 0 && b.top < ys[i - 1].bottom - 0.01).length;
  const r = (v) => Math.round(v * 100) / 100;
  return {
    columns: cols.size, cw: r(list[0].width), seams: r(seams),
    dots: r(dots), rows: Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, r(v)])),
    runs: paths.length, vertices, offDot: r(offDot), markers,
    starts: starts.map(r), today: t ? [r(t.left - tc.left), r(t.width - tc.width)] : null,
    overlaps, labelsEnd: r(labelsEnd), letters: [...svg.querySelectorAll("text")].filter((e) => /^[CMS]$/.test(e.textContent)).length,
    secretions: svg.querySelectorAll("[data-row=secretion]").length,
    scroll: document.documentElement.scrollWidth - innerWidth,
  };
})()`;
const MEASURE = measure(SECTION);

// The design's colours, as the browser computes them, and every colour
// painted in a section's drawings: the Graph section's, or the bar charts'.
const COLOURS_OF = (section) => `(() => {
  const tokens = {};
  for (const name of ["surface", "sheet", "ink", "muted", "berry", "accent", "blush", "grid", "grid-strong", "rule", "danger"]) {
    const p = document.createElement("p"); p.style.color = "var(--color-" + name + ")"; document.body.append(p);
    tokens[getComputedStyle(p).color] = name; p.remove();
  }
  const used = {};
  for (const e of (${section}).querySelectorAll("svg circle, svg rect, svg line, svg path, svg text")) {
    if (e.closest("defs")) continue;
    const st = getComputedStyle(e);
    // A line has no inside, so its fill paints nothing.
    const paints = e.tagName === "line" ? [["stroke", st.stroke]] : [["fill", st.fill], ["stroke", st.stroke]];
    for (const [what, c] of paints) {
      if (c === "none" || c === "rgba(0, 0, 0, 0)") continue;
      used[c] = tokens[c] ?? "NOT A TOKEN: " + e.tagName + " " + what + " " + (e.getAttribute("class") ?? "");
    }
  }
  return used;
})()`;
const COLOURS = COLOURS_OF(SECTION);

const near = (v, limit = 0.5) => v <= limit;
try {
  // A phone turned back upright: the page narrows under a drawn chart.
  // Emulation narrows the page but not innerWidth, so the chart is
  // compared with the page's own width.
  await goto("/design");
  const widths = () => js(`[document.querySelector("main").getBoundingClientRect().width, Number((${SECTION}).querySelector("svg.recharts-surface").getAttribute("width"))]`);
  await S("Emulation.setDeviceMetricsOverride", { width: 360, height: 844, deviceScaleFactor: 2, mobile: true });
  await waitFor(`(${SECTION}).querySelector("svg.recharts-surface").getAttribute("width") === "360"`, "the chart to narrow", 3000);
  check("the chart narrows with the page", JSON.stringify(await widths()) === "[360,360]", JSON.stringify(await widths()));
  await S("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await waitFor(`(${SECTION}).querySelector("svg.recharts-surface").getAttribute("width") === "390"`, "the chart to widen", 3000);
  check("…and widens with it", JSON.stringify(await widths()) === "[390,390]", JSON.stringify(await widths()));

  for (const width of [390, 360]) {
    // Loaded at each width, so that the page's own width is the phone's.
    await S("Emulation.setDeviceMetricsOverride", { width, height: 844, deviceScaleFactor: 2, mobile: true });
    await goto("/design");
    check(`the page is ${width}px wide`, await js("innerWidth") === width, String(await js("innerWidth")));
    for (const n of [7, 14, 30, 90]) {
      await showDays(n);
      const m = await js(MEASURE);
      const at = `${n} days at ${width}px`;
      console.log(`      ${at}: ${JSON.stringify(m)}`);
      check(`${at}: one column a day, edge to edge`, m.columns === n && near(m.seams, 0.01), `${m.columns} columns, seams ${m.seams}`);
      check(`${at}: every dot and row mark centred in its column`, near(m.dots) && Object.values(m.rows).every((v) => near(v)), JSON.stringify([m.dots, m.rows]));
      check(`${at}: the line passes through the dots`, m.vertices > 0 && near(m.offDot), `${m.vertices} vertices, ${m.offDot}px off`);
      // The starts are 20/08, 17/09 and 15/10: none in the last 7 or 14 days.
      const starts = { 7: 0, 14: 0, 30: 1, 90: 3 }[n];
      check(`${at}: ${starts} start line(s), on day 1's left edge`, m.starts.length === starts && m.starts.every((v) => near(v)), JSON.stringify(m.starts));
      check(`${at}: today's shading is today's column`, m.today && near(Math.abs(m.today[0])) && near(Math.abs(m.today[1])), JSON.stringify(m.today));
      check(`${at}: no labels overlap, temperatures included`, m.overlaps.date === 0 && m.overlaps.day === 0 && m.overlaps.temperature === 0, JSON.stringify(m.overlaps));
      check(`${at}: a letter on each secretion mark at 17px a column or more, none below`, m.letters === (m.cw >= 17 ? m.secretions : 0), `${m.cw}px, ${m.letters} letters, ${m.secretions} marks`);
      check(`${at}: nothing wider than the phone, and no label cut at its edge`, m.scroll <= 0 && m.labelsEnd <= width, `${m.scroll}px too wide, labels to ${m.labelsEnd}`);
      // Off the scale (35.80–37.50 at most): 06/11's fever at 38.40, and at
      // 90 days 28/08 at 35.60 and 05/09's disturbed fever at 38.90 too.
      // The value is written from 17px a column.
      const offDates = n === 90 ? ["2026-08-28", "2026-09-05", "2026-11-06"] : ["2026-11-06"];
      const wantOff = { "2026-08-28": ["below", false], "2026-09-05": ["above", true], "2026-11-06": ["above", false] };
      check(`${at}: readings off the scale are markers, pointing out, tips on the plot's edge`,
        JSON.stringify(m.markers.map((k) => k.date)) === JSON.stringify(offDates)
          && m.markers.every((k) => k.off === wantOff[k.date][0] && k.ring === wantOff[k.date][1] && near(k.tipOff, 0.01)),
        JSON.stringify(m.markers));
      check(`${at}: …with no dot of their own`, await js(`${JSON.stringify(offDates)}.every((d) => !(${SECTION}).querySelector('[data-dot="' + d + '"]'))`));
      check(`${at}: …their value written inside the plot at 17px a column or more, none below`,
        m.markers.every((k) => (m.cw >= 17 ? k.value === "38.40" : k.value === null) && k.inside), `${m.cw}px, ${JSON.stringify(m.markers)}`);
      const temps = await js(`[...(${SECTION}).querySelectorAll(".recharts-cartesian-axis-tick-value")].map((t) => t.textContent)`);
      if (n === 14) {
        // The fever stretches the axis only to its limit, 37.5: a label on
        // every 0.1 still fits.
        check(`${at}: the axis stops at 37.5, labelled every 0.1`, temps.join(" ") === "36.2 36.3 36.4 36.5 36.6 36.7 36.8 36.9 37.0 37.1 37.2 37.3 37.4 37.5", temps.join(" "));
      }
      if (n === 90) {
        check(`${at}: three cycle starts, one on a day without an entry (E13)`, m.starts.length === 3
          && await js(`Boolean((${SECTION}).querySelector('[data-start="2026-09-17"]')) && !(${SECTION}).querySelector('[data-dot="2026-09-17"]')`));
        check(`${at}: day 1 always has its circle`, await js(`(${SECTION}).querySelectorAll("[data-row=day] circle").length`) === 3);
        check(`${at}: dots shrink to 2.6`, await dotRadius("2026-11-08") === 2.6, String(await dotRadius("2026-11-08")));
        // The fevers and the low reading take the axis to its limit,
        // 35.80–37.50, and no further: labels every 0.2.
        check(`${at}: the axis is at its limit, 35.8 to 37.5, labelled every 0.2`, temps.join(" ") === "35.8 36.0 36.2 36.4 36.6 36.8 37.0 37.2 37.4", temps.join(" "));
      }
      if (n === 14 && width === 390) {
        await shotInView("p-chart-14", CHART);
      }
      if (n === 90) {
        await shotInView(`p-chart-90${width === 360 ? "-360" : ""}`, CHART);
      }
    }
  }
  await S("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

  // ---- the line, 26/10 to 08/11 ----
  // 26 T, 27 T, 28 entry without a temperature, 29 T, 30 a tag without a
  // temperature, 31 T, 01 disturbed, 02 missing, 03 T, 04 T, 05 disturbed,
  // 06 T, 07 T, 08 T. Two runs: 26–27, and 03–08 stepping over 05.
  await showDays(14);
  const m14 = await js(MEASURE);
  check("two runs: the line stops at each gap, and a lone reading has no line", m14.runs === 2, `${m14.runs} runs`);
  // 2 + 5 vertices: had 31/10 been joined across the ring and the missing
  // day (E6), or 29/10 across the tag without a temperature (E18), there
  // would be more.
  check("…the second steps over the ring on 05/11 (AC-10): 2 + 5 vertices", m14.vertices === 2 + 5, `${m14.vertices} vertices`);
  check("rings on the two disturbed days, dots elsewhere", JSON.stringify(await js(`[...(${SECTION}).querySelectorAll("[data-ring]")].map((e) => e.dataset.dot)`)) === JSON.stringify(["2026-11-01", "2026-11-05"]));
  check("no dot where there's no temperature (AC-13, E18)", await js(`["2026-10-28", "2026-10-30", "2026-11-02"].every((d) => !(${SECTION}).querySelector('[data-dot="' + d + '"]'))`));
  const label = (date) => js(`(${SECTION}).querySelector('[data-column][data-date="${date}"]').getAttribute("aria-label")`);
  check("each column tells a screen reader its day", await label("2026-11-05") === "05/11/2026: 36.68 °C, disturbed" && await label("2026-11-02") === "02/11/2026: no reading", await label("2026-11-05"));

  // ---- raw readings and the legend (AC-15) ----
  const ghosts = () => js(`[...(${SECTION}).querySelectorAll("[data-ghost]")].map((e) => e.dataset.ghost)`);
  const legendHasGhost = () => js(`(${SECTION}).innerText.includes("Raw reading, before the time adjustment")`);
  const dotY = () => js(`(${SECTION}).querySelector('[data-dot="2026-11-08"]').getAttribute("cy")`);
  const before = await dotY();
  check("raw readings start hidden, and so does their legend row", (await ghosts()).length === 0 && !(await legendHasGhost()));
  await js(`[...(${SECTION}).querySelectorAll("label")].find((l) => l.textContent.trim() === "Show raw readings").click()`);
  await sleep(150);
  // 06/11 was taken late too, but its raw reading is off the scale: drawn
  // at the edge, it would read as the marker.
  check("the switch shows a raw reading for each adjusted day only (AC-3), none off the scale", JSON.stringify(await ghosts()) === JSON.stringify(["2026-10-27", "2026-11-04", "2026-11-07"]), JSON.stringify(await ghosts()));
  check("…and the legend gains its row", await legendHasGhost());
  check("a late reading's raw value is above its dot, an early one's below", await js(`(() => {
    const y = (sel) => { const b = (${SECTION}).querySelector(sel).getBoundingClientRect(); return b.top + b.height / 2; };
    return y('[data-ghost="2026-11-07"] circle') < y('[data-dot="2026-11-07"]') && y('[data-ghost="2026-11-04"] circle') > y('[data-dot="2026-11-04"]'); })()`));
  check("the axis doesn't move when raw readings show", await dotY() === before, `${before} then ${await dotY()}`);

  // ---- taps and the keyboard ----
  await tap("2026-11-05", 0.97);
  check("a tap on the secretion row opens that day", await selected() === "2026-11-05", String(await selected()));
  check("…which is shaded, with its dot 2px larger", await dotRadius("2026-11-05") === 7.5, String(await dotRadius("2026-11-05")));
  await shotInView("p-chart-selected", CHART);
  await key("ArrowLeft", "ArrowLeft", 37);
  await key("ArrowLeft", "ArrowLeft", 37);
  await key("Enter", "Enter", 13);
  check("← ← Enter opens two days earlier", await selected() === "2026-11-03", String(await selected()));
  await key("End", "End", 35);
  await key(" ", "Space", 32);
  check("End, then Space, opens the last day", await selected() === "2026-11-08", String(await selected()));
  check("the chart is one tab stop", await js(`(${SECTION}).querySelectorAll('[data-column][tabindex="0"]').length`) === 1);
  // Pe'er's condition for the marker: its day can still be opened.
  const markerWidth = () => js(`(${SECTION}).querySelector('[data-marker="2026-11-06"] path').getBBox().width`);
  check("an unselected marker is as wide as its dot and 1px each side", await markerWidth() === 2 * (5.5 + 1), String(await markerWidth()));
  await tap("2026-11-06", 0.02);
  check("a tap on the fever's marker opens its day", await selected() === "2026-11-06", String(await selected()));
  check("…which grows like a dot", await markerWidth() === 2 * (5.5 + 2 + 1), String(await markerWidth()));
  check("…and tells a screen reader its real reading", await label("2026-11-06") === "06/11/2026: 38.40 °C", await label("2026-11-06"));
  await shotInView("p-chart-fever", CHART);
  await showDays(90);
  await tap("2026-11-02", 0.4);
  check("at 90 days, a tap on a missing day opens the nearest reading", await selected() === "2026-11-01", String(await selected()));
  await tap("2026-11-08", 0.4);
  check("…and a tap on a day with an entry opens that day", await selected() === "2026-11-08", String(await selected()));

  // ---- colours ----
  const used = await js(COLOURS);
  console.log(`      colours: ${JSON.stringify(used)}`);
  check("every colour in the chart and the legend is a design token", Object.values(used).every((v) => !v.startsWith("NOT A TOKEN")), JSON.stringify(used));
  // Milky and sticky, as painted over the paper: at least 40 apart in RGB
  // (Pe'er, 7 December 2026: they were 25.7 apart and looked the same).
  // The legend's samples must look like the chart's marks.
  const painted = await js(`(() => {
    const rgb = (c) => c.match(/\\d+/g).slice(0, 3).map(Number);
    const p = document.createElement("p"); p.style.color = "var(--color-sheet)"; document.body.append(p);
    const sheet = rgb(getComputedStyle(p).color); p.remove();
    const look = (e) => { const a = Number(e.getAttribute("fill-opacity") ?? 1);
      return rgb(getComputedStyle(e).fill).map((c, i) => Math.round(a * c + (1 - a) * sheet[i])); };
    const chart = (date) => look((${SECTION}).querySelector('svg.recharts-surface [data-row="secretion"][data-date="' + date + '"]'));
    const sample = (letter) => look([...(${LEGEND}).querySelectorAll("svg")].find((v) => v.textContent === letter).querySelector("rect"));
    return { milky: chart("2026-10-26"), sticky: chart("2026-10-30"), legendMilky: sample("M"), legendSticky: sample("S") };
  })()`);
  const apart = Math.hypot(...painted.milky.map((c, i) => c - painted.sticky[i]));
  check("milky and sticky are clearly different colours", apart >= 40, `${apart.toFixed(1)} apart: ${JSON.stringify(painted)}`);
  check("…and the legend's samples match the chart's", JSON.stringify(painted.legendMilky) === JSON.stringify(painted.milky)
    && JSON.stringify(painted.legendSticky) === JSON.stringify(painted.sticky), JSON.stringify(painted));
  const markerPaint = await js(`(() => {
    const paint = (e) => { const s = getComputedStyle(e); return [s.fill, s.stroke, s.strokeWidth]; };
    return { chart: paint((${SECTION}).querySelector('[data-marker="2026-11-06"] path')), legend: paint((${LEGEND}).querySelector("[data-legend-marker]")) };
  })()`);
  check("the legend explains the off-scale marker, drawn as the chart draws it",
    await js(`(${LEGEND}).innerText.includes("Reading off the scale, such as a fever")`) && JSON.stringify(markerPaint.chart) === JSON.stringify(markerPaint.legend), JSON.stringify(markerPaint));
  await shotInView("p-legend", LEGEND);

  // ---- Cycle view: never fewer than 14 columns ----
  for (const width of [390, 360]) {
    await S("Emulation.setDeviceMetricsOverride", { width, height: 844, deviceScaleFactor: 2, mobile: true });
    await goto("/design");
    for (const cycle of [1, 3, 28, 60, 150]) {
      // Over 90 days, the latest 90: days 61 to 150, without the start.
      const n = Math.min(cycle, 90);
      await showDays(cycle, CYCLE_SECTION, n);
      const m = await js(measure(CYCLE_SECTION));
      const at = `a cycle of ${cycle} at ${width}px`;
      // The paper's upright lines, left to right: every column's left edge
      // and the plot's right one. And what is written past the last day.
      const paper = await js(`(() => { const root = ${CYCLE_SECTION};
        const svg = root.querySelector("svg.recharts-surface"), left = svg.getBoundingClientRect().left;
        const cols = [...root.querySelectorAll("[data-column]")].map((c) => c.getBoundingClientRect());
        const xs = [...svg.querySelectorAll("line")].filter((l) => l.getAttribute("x1") === l.getAttribute("x2") && !l.closest("[data-start]"))
          .map((l) => left + Number(l.getAttribute("x1")));
        const first = cols[0].left, end = cols.at(-1).right;
        const middle = (e) => { const b = e.getBoundingClientRect(); return b.left + b.width / 2; };
        return { first, end, right: Math.max(...xs), lines: new Set(xs.map((x) => x.toFixed(2))).size,
          past: [...svg.querySelectorAll("text, circle, [data-row]")].filter((e) => middle(e) > end + 1).length }; })()`);
      console.log(`      ${at}: ${JSON.stringify({ ...m, paper })}`);
      const slots = Math.max(n, 14);
      check(`${at}: ${n} column(s), each 1/${slots} of the paper`, m.columns === n && near(m.seams, 0.01)
        && near(Math.abs(m.cw - ((n < 14 ? paper.right : paper.end) - paper.first) / slots), 0.02), `${m.cw}px, ${JSON.stringify(paper)}`);
      check(`${at}: every dot and row mark centred in its column`, near(m.dots) && Object.values(m.rows).every((v) => near(v)), JSON.stringify([m.dots, m.rows]));
      check(`${at}: the line passes through the dots, and one reading has none`, n === 1 ? m.vertices === 0 : m.vertices > 0 && near(m.offDot), `${m.vertices} vertices, ${m.offDot}px off`);
      check(`${at}: its start line on day 1's left edge, today's shading on today`, (cycle > 90 ? m.starts.length === 0 : m.starts.length === 1 && near(m.starts[0]))
        && m.today && near(Math.abs(m.today[0])) && near(Math.abs(m.today[1])), JSON.stringify([m.starts, m.today]));
      check(`${at}: no labels overlap, nothing wider than the phone, no label cut at its edge`, Object.values(m.overlaps).every((v) => v === 0) && m.scroll <= 0 && m.labelsEnd <= width, JSON.stringify([m.overlaps, m.scroll, m.labelsEnd]));
      if (cycle === 150) {
        const days = await js(`[...(${CYCLE_SECTION}).querySelectorAll('[data-row="day"]')].map((e) => e.textContent)`);
        check(`${at}: days every 12th, back from 150`, days.join(" ") === "66 78 90 102 114 126 138 150", days.join(" "));
      }
      check(`${at}: nothing is written or marked past the last day`, paper.past === 0, `${paper.past} marks`);
      if (n < 14) {
        check(`${at}: the spare columns are ruled like the others`, paper.lines === 15, `${paper.lines} lines`);
      }
      if (n === 3) {
        const y = await js(`(() => { const c = (${CYCLE_SECTION}).querySelector("[data-column]"); c.scrollIntoView({ block: "center" });
          const b = c.getBoundingClientRect(); return b.top + b.height * 0.4; })()`);
        for (const type of ["mousePressed", "mouseReleased"]) {
          await S("Input.dispatchMouseEvent", { type, x: paper.end + m.cw * 4.5, y, button: "left", clickCount: 1 });
        }
        await sleep(150);
        check(`${at}: a tap on a spare column opens nothing`, await js(`(${CYCLE_SECTION}).querySelector("[data-selected]") === null`));
      }
      if (width === 390) {
        await shotInView(`p-chart-cycle-${cycle}`, `(${CYCLE_SECTION}).querySelector(".bg-sheet")`);
      }
    }
  }

  // ---- the Cycles screen's bar chart (Slice 8; design-brief §6.4, AC-25) ----
  // At the end, so that nothing here reloads the page under a picture above.
  const BARS = `[...document.querySelectorAll("h2")].find((h) => h.textContent === "Cycle lengths").parentElement`;
  const sample = (name) => `(${BARS}).querySelector('[data-sample=${q(name)}]')`;
  const barsMeasure = (name) => js(`(() => { const root = ${sample(name)}; const svg = root.querySelector("svg");
    const texts = [...svg.querySelectorAll("text")].map((t) => ({ t: t.textContent, b: t.getBoundingClientRect() }));
    let overlaps = 0;
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i].b, b = texts[j].b;
      if (a.right > b.left + 0.5 && b.right > a.left + 0.5 && a.bottom > b.top + 0.5 && b.bottom > a.top + 0.5) overlaps++;
    }
    const rects = [...svg.querySelectorAll("[data-bar] rect")];
    const ongoing = rects.filter((r) => r.getAttribute("stroke-dasharray"));
    return { bars: rects.length, listed: Number(svg.dataset.bars), overlaps,
      right: Math.max(...texts.map((x) => x.b.right), svg.getBoundingClientRect().right), left: Math.min(...texts.map((x) => x.b.left)),
      values: [...svg.querySelectorAll("[data-value]")].map((e) => e.textContent),
      dates: svg.querySelectorAll("[data-date]").length, breaks: svg.querySelectorAll("[data-break]").length,
      ongoing: ongoing.map((r) => [r.getAttribute("fill-opacity"), r.getAttribute("stroke-dasharray")]),
      label: svg.getAttribute("aria-label"), role: svg.getAttribute("role") }; })()`);
  const SAMPLES = ["4 cycles", "7 cycles", "14 cycles, a year", "27 cycles, two years", "66 cycles, five years",
    "One of 150 days", "One of 42 days", "The current one on day 120", "Only the current one"];
  for (const width of [390, 360]) {
    await S("Emulation.setDeviceMetricsOverride", { width, height: 844, deviceScaleFactor: 2, mobile: true });
    await goto("/design");
    await waitFor(`(${BARS}).querySelectorAll("svg").length === ${SAMPLES.length}`, "the bar charts");
    for (const name of SAMPLES) {
      const m = await barsMeasure(name);
      const at = `bars, ${name}, at ${width}px`;
      console.log(`      ${at}: ${JSON.stringify({ ...m, values: m.values.length })}`);
      check(`${at}: one bar per cycle, the current one faded and dashed`, m.bars === m.listed && m.ongoing.length === 1
        && m.ongoing[0][0] === "0.3" && m.ongoing[0][1] === "3 3", JSON.stringify([m.bars, m.listed, m.ongoing]));
      check(`${at}: no two labels overlap, none past the phone's edges`, m.overlaps === 0 && m.right <= width && m.left >= 0,
        JSON.stringify([m.overlaps, m.left, m.right]));
      check(`${at}: "ongoing" is written, and the newest date`, m.values.includes("ongoing") && m.dates >= 1, JSON.stringify(m.values));
      check(`${at}: one image for a screen reader`, m.role === "img" && m.label === "Cycle lengths, oldest first");
      if (name === "4 cycles" || name === "7 cycles" || name === "14 cycles, a year") {
        check(`${at}: every value, and at least four dates`, m.values.length === m.bars && m.dates >= Math.min(m.bars, 4), JSON.stringify([m.values, m.dates]));
      }
      if (name === "One of 150 days") {
        check(`${at}: cut by a break mark, its length written`, m.breaks === 1 && m.values.includes("150"), JSON.stringify([m.breaks, m.values]));
      }
      if (name === "The current one on day 120") {
        check(`${at}: the current cycle is cut too`, m.breaks === 1, String(m.breaks));
      }
      if (name === "One of 42 days" || name.endsWith("cycles") || name.endsWith("year") || name.endsWith("years")) {
        check(`${at}: nothing cut`, m.breaks === 0, String(m.breaks));
      }
    }
    const axes = await js(`[...(${sample("One of 42 days")}).querySelectorAll("svg > g:not([data-bar]) > text")].map((t) => t.textContent).join(" ")`);
    check(`bars at ${width}px: a 42-day cycle raises the axis to 42`, axes === "0 7 14 21 28 35 42", axes);
    const scroll = await js(`document.documentElement.scrollWidth - ${width}`);
    check(`bars at ${width}px: the page is no wider than the phone`, scroll <= 0, String(scroll));
    // Every colour the bar charts paint is one of the design's.
    const used = await js(COLOURS_OF(BARS));
    check(`bars at ${width}px: every colour painted is a token`, Object.values(used).every((v) => !v.startsWith("NOT A TOKEN")), JSON.stringify(used));
    if (width === 390) {
      for (const [file, name] of [["4", "4 cycles"], ["14", "14 cycles, a year"], ["66", "66 cycles, five years"],
        ["150-days", "One of 150 days"], ["current-120", "The current one on day 120"]]) {
        await shotInView(`p-bars-${file}`, sample(name));
      }
    } else {
      await shotInView("p-bars-360", sample("14 cycles, a year"));
    }
  }
} catch (error) {
  failed++;
  console.log("STOPPED: " + error.message);
}

const csp = consoleLines.filter((l) => /content security policy|refused to/i.test(l));
check("no Content-Security-Policy violation", csp.length === 0, csp.join(" | "));
const errors = consoleLines.filter((l) => /^\[(error|warning|console\.error|console\.warn|console\.warning)\]/.test(l));
for (const line of consoleLines) console.log("   console: " + line.slice(0, 200));
console.log(`console: ${consoleLines.length} lines, ${errors.length} errors or warnings; failed loads: ${failedLoads.join(", ") || "none"}`);
for (const line of [...new Set(errors)].slice(0, 12)) console.log("   " + line.slice(0, 220));
// The app has no favicon yet: the browser's own request for one is the
// only failure allowed.
const favicon = failedLoads.filter((u) => u.endsWith("/favicon.ico")).length;
check("no error or warning in the console but the missing favicon", errors.length === favicon && failedLoads.length === favicon, failedLoads.join(", "));
console.log(failed === 0 ? "ALL CHECKS PASSED" : `${failed} CHECK(S) FAILED`);
ws.close(); chrome.kill();
process.exit(failed === 0 ? 0 : 1);
