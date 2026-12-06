// SPIKE ONLY (branch spike/graph-rows, never merged). The rows under the
// plot (Date, Day, Bleeding, Secretion; docs/design-brief.md §6.1), three
// ways, to measure before Pe'er picks one (docs/tech-stack.md §8):
//   A  a custom X-axis tick draws each day's four rows
//   B  an HTML grid under the chart, inset by the Y axis and right margin
//   C  a child of LineChart draws them in the same SVG, from Recharts'
//      usePlotArea and useXAxisScale
// The plot is the same in all three. /spike?opt=A|B|C&range=14|90
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import {
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  XAxis,
  YAxis,
  usePlotArea,
  useXAxisScale,
  useYAxisScale,
  type DotItemDotProps,
  type LabelProps,
  type XAxisTickContentProps,
} from "recharts";
import { ALL_DAYS, TODAY, type SpikeDay } from "./rowsData";

const params = new URLSearchParams(window.location.search);
const OPT = (["A", "B", "C"] as const).find((o) => o === params.get("opt")) ?? "C";
const RANGE = Number(params.get("range")) || 14;

// The mock's geometry (docs/design/mock.html, renderChart).
const Y_W = 60;
const TOP = 18;
const RIGHT = 4;
const PLOT_H = 236;
const GAP = 8;
const ROW = 21;
const ROWS_H = GAP + ROW * 4 + 2;
const LABELS = ["Date", "Day", "Bleeding", "Secretion"];
const LETTER = { sticky: "S", milky: "M", clear: "C" } as const;
const SEC_CLASS = {
  sticky: "fill-grid-strong",
  milky: "fill-accent opacity-[.42]",
  clear: "fill-accent",
} as const;

type Row = {
  date: string;
  v: number | null;
  day: SpikeDay;
  [segment: `s${number}`]: number | undefined;
};

function density(cw: number) {
  return {
    k: cw >= 17 ? 1 : Math.ceil(19 / cw),
    letters: cw >= 17,
    r: cw >= 17 ? 5.5 : cw >= 9 ? 4 : 2.6,
  };
}
const shown = (i: number, n: number, k: number) => (n - 1 - i) % k === 0;
const dayOfMonth = (date: string) => String(Number(date.slice(8)));

// The spike's segments (spike/graph): a missing day ends a run, a
// disturbed one is stepped over.
function runs(days: SpikeDay[]): number[][] {
  const out: number[][] = [];
  let cur: number[] = [];
  days.forEach((d, i) => {
    if (d.value === null) {
      if (cur.length) out.push(cur);
      cur = [];
    } else if (!d.disturbed) cur.push(i);
  });
  if (cur.length) out.push(cur);
  return out;
}

function useWidth(ref: RefObject<HTMLElement | null>): number {
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

// ---- the four rows of one day, in SVG, centred on cx (A and C) ----------

function DayMarks({
  d,
  cx,
  cw,
  top,
  showLabel,
  letters,
}: {
  d: SpikeDay;
  cx: number;
  cw: number;
  top: number;
  showLabel: boolean;
  letters: boolean;
}) {
  const mid = (r: number) => top + ROW * (r + 0.5);
  const out: ReactNode[] = [];
  if (showLabel)
    out.push(
      <text key="date" data-row="date" data-date={d.date} x={cx} y={mid(0)}
        textAnchor="middle" dominantBaseline="central"
        className={`text-[11px] tabular-nums ${d.date === TODAY ? "fill-ink font-extrabold" : "fill-muted font-medium"}`}>
        {dayOfMonth(d.date)}
      </text>,
    );
  if (d.cycleDay === "1")
    out.push(
      <g key="day" data-row="day" data-date={d.date}>
        <circle cx={cx} cy={mid(1)} r={Math.max(6, Math.min(8.5, cw / 2 - 1))}
          className="fill-accent stroke-ink" strokeWidth={1} />
        <text x={cx} y={mid(1)} textAnchor="middle" dominantBaseline="central"
          className="fill-ink text-[11px] font-extrabold">1</text>
      </g>,
    );
  else if (d.cycleDay !== "" && showLabel)
    out.push(
      <text key="day" data-row="day" data-date={d.date} x={cx} y={mid(1)}
        textAnchor="middle" dominantBaseline="central"
        className="fill-muted text-[11px] font-medium tabular-nums">
        {d.cycleDay}
      </text>,
    );
  if (d.bleeding === "bleeding") {
    const w = Math.max(1.5, Math.min(cw - 4, 13));
    out.push(
      <rect key="bleed" data-row="bleed" data-date={d.date} x={cx - w / 2}
        y={mid(2) - 6} width={w} height={12} rx={Math.min(3, w / 2)}
        className="fill-berry" />,
    );
  } else if (d.bleeding === "spotting")
    out.push(
      <circle key="bleed" data-row="bleed" data-date={d.date} cx={cx} cy={mid(2)}
        r={Math.max(1.2, Math.min(3, cw / 3))} className="fill-berry" />,
    );
  if (d.secretion) {
    const w = Math.max(1.5, Math.min(cw - 3, 16));
    out.push(
      <rect key="sec" data-row="sec" data-date={d.date} x={cx - w / 2}
        y={mid(3) - 7} width={w} height={14} rx={Math.min(3, w / 2)}
        className={SEC_CLASS[d.secretion]} />,
    );
    if (letters)
      out.push(
        <text key="sect" x={cx} y={mid(3) + 0.5} textAnchor="middle"
          dominantBaseline="central" className="fill-ink text-[10px] font-bold">
          {LETTER[d.secretion]}
        </text>,
      );
  }
  return <>{out}</>;
}

// The rows' paper and labels, given the plot's left and right (A and C).
function RowsPaper({ left, right, top, edges }: { left: number; right: number; top: number; edges: number[] }) {
  return (
    <g>
      {[0, 1, 2, 3, 4].map((r) => (
        <line key={`h${r}`} x1={left} x2={right} y1={top + r * ROW} y2={top + r * ROW}
          className={r === 0 || r === 4 ? "stroke-grid-strong" : "stroke-grid"} />
      ))}
      {edges.map((x, i) => (
        <line key={`v${i}`} x1={x} x2={x} y1={top} y2={top + ROW * 4} className="stroke-grid" />
      ))}
      {LABELS.map((l, r) => (
        <text key={l} x={left - 7} y={top + ROW * (r + 0.5)} textAnchor="end"
          dominantBaseline="central" className="fill-muted text-[10.5px] font-medium">
          {l}
        </text>
      ))}
    </g>
  );
}

// ---- the plot's paper, the same in all three ------------------------------

function PlotPaper({ days, lo, hi }: { days: SpikeDay[]; lo: number; hi: number }) {
  const plot = usePlotArea();
  const x = useXAxisScale();
  const y = useYAxisScale();
  if (!plot || !x || !y) return null;
  const out: ReactNode[] = [];
  for (let v = lo; v <= hi; v += 5) {
    const yy = y(v / 100) ?? 0;
    out.push(
      <line key={`h${v}`} x1={plot.x} x2={plot.x + plot.width} y1={yy} y2={yy}
        className={v % 10 === 0 ? "stroke-grid-strong" : "stroke-grid"} />,
    );
  }
  const cw = plot.width / days.length;
  if (cw >= 7)
    days.forEach((d, i) => {
      const xx = x(d.date, { position: "start" }) ?? 0;
      out.push(<line key={`v${i}`} x1={xx} x2={xx} y1={plot.y} y2={plot.y + plot.height} className="stroke-grid" />);
    });
  return <g>{out}</g>;
}

// ---- C: one child of LineChart -------------------------------------------

function RowsC({ days }: { days: SpikeDay[] }) {
  const plot = usePlotArea();
  const x = useXAxisScale();
  if (!plot || !x) return null;
  const n = days.length;
  const cw = plot.width / n;
  const top = plot.y + plot.height + GAP;
  const bottom = top + ROW * 4;
  const { k, letters } = density(cw);
  const start = (d: SpikeDay) => x(d.date, { position: "start" }) ?? 0;
  const mid = (d: SpikeDay) => x(d.date, { position: "middle" }) ?? 0;
  const edges = cw >= 7 ? days.map(start) : [];
  return (
    <g data-option="C">
      {days.filter((d) => d.date === TODAY).map((d) => (
        <rect key="today" data-row="today" x={start(d)} y={plot.y} width={cw}
          height={bottom - plot.y} className="fill-blush" />
      ))}
      <RowsPaper left={plot.x} right={plot.x + plot.width} top={top} edges={edges} />
      {days.map((d, i) => (
        <DayMarks key={d.date} d={d} cx={mid(d)} cw={cw} top={top}
          showLabel={shown(i, n, k)} letters={letters} />
      ))}
      {days.filter((d) => d.isStart).map((d) => (
        <g key={d.date}>
          <line data-row="start" data-date={d.date} x1={start(d)} x2={start(d)}
            y1={plot.y - 4} y2={bottom} className="stroke-ink" strokeOpacity={0.7}
            strokeDasharray="4 3" />
          <circle cx={start(d)} cy={plot.y - 8} r={4.5} className="fill-accent stroke-ink" strokeWidth={1.5} />
        </g>
      ))}
    </g>
  );
}

// ---- A: a custom tick, one per day ---------------------------------------

type TickAProps = Partial<XAxisTickContentProps> & { days: SpikeDay[] };

function TickA({ x, payload, index, days }: TickAProps) {
  const plot = usePlotArea();
  if (!plot || payload === undefined || index === undefined) return null;
  const n = days.length;
  const cw = plot.width / n;
  const top = plot.y + plot.height + GAP;
  const bottom = top + ROW * 4;
  const { k, letters } = density(cw);
  const d = days[index];
  // Recharts' tick x: measured below against the dots, not assumed.
  const cx = Number(x);
  const left = cx - cw / 2;
  return (
    <g data-option="A">
      {d.date === TODAY && (
        <rect data-row="today-rows" x={left} y={top} width={cw} height={bottom - top} className="fill-blush" />
      )}
      {index === 0 && (
        <RowsPaper left={plot.x} right={plot.x + plot.width} top={top}
          edges={cw >= 7 ? days.map((_, i) => plot.x + cw * i) : []} />
      )}
      <DayMarks d={d} cx={cx} cw={cw} top={top} showLabel={shown(index, n, k)} letters={letters} />
      {d.isStart && (
        <line data-row="start-rows" data-date={d.date} x1={left} x2={left} y1={top} y2={bottom}
          className="stroke-ink" strokeOpacity={0.7} strokeDasharray="4 3" />
      )}
    </g>
  );
}

// ---- B: HTML under the chart ----------------------------------------------

function RowsB({ days, width }: { days: SpikeDay[]; width: number }) {
  const n = days.length;
  const cw = (width - Y_W - RIGHT) / n;
  const { k, letters } = density(cw);
  return (
    <div data-option="B" className="relative" style={{ marginLeft: Y_W, marginRight: RIGHT }}>
      <div className="absolute top-0 text-right" style={{ left: -Y_W, width: Y_W - 7 }}>
        {LABELS.map((l) => (
          <div key={l} className="text-muted flex items-center justify-end text-[10.5px] font-medium" style={{ height: ROW }}>
            {l}
          </div>
        ))}
      </div>
      <div className="border-grid-strong flex border-y">
        {days.map((d, i) => (
          <div key={d.date}
            className={`relative min-w-0 flex-[1_1_0] ${d.date === TODAY ? "bg-blush" : ""} ${cw >= 7 && i > 0 ? "border-grid border-l" : ""}`}
            data-row={d.date === TODAY ? "today-rows" : undefined}>
            {d.isStart && (
              <div data-row="start-rows" data-date={d.date}
                className="border-ink/70 absolute inset-y-0 left-0 border-l border-dashed" />
            )}
            <div className="flex items-center justify-center" style={{ height: ROW }}>
              {shown(i, n, k) && (
                <span data-row="date" data-date={d.date}
                  className={`text-[11px] tabular-nums ${d.date === TODAY ? "text-ink font-extrabold" : "text-muted font-medium"}`}>
                  {dayOfMonth(d.date)}
                </span>
              )}
            </div>
            <div className="flex items-center justify-center" style={{ height: ROW }}>
              {d.cycleDay === "1" ? (
                <span data-row="day" data-date={d.date}
                  className="bg-accent border-ink text-ink flex shrink-0 items-center justify-center rounded-full border text-[11px] font-extrabold"
                  style={{ width: 2 * Math.max(6, Math.min(8.5, cw / 2 - 1)), height: 2 * Math.max(6, Math.min(8.5, cw / 2 - 1)) }}>
                  1
                </span>
              ) : (
                d.cycleDay !== "" && shown(i, n, k) && (
                  <span data-row="day" data-date={d.date} className="text-muted text-[11px] font-medium tabular-nums">
                    {d.cycleDay}
                  </span>
                )
              )}
            </div>
            <div className="flex items-center justify-center" style={{ height: ROW }}>
              {d.bleeding === "bleeding" && (
                <span data-row="bleed" data-date={d.date} className="bg-berry block rounded-[3px]"
                  style={{ width: Math.max(1.5, Math.min(cw - 4, 13)), height: 12 }} />
              )}
              {d.bleeding === "spotting" && (
                <span data-row="bleed" data-date={d.date} className="bg-berry block rounded-full"
                  style={{ width: 2 * Math.max(1.2, Math.min(3, cw / 3)), height: 2 * Math.max(1.2, Math.min(3, cw / 3)) }} />
              )}
            </div>
            <div className="flex items-center justify-center" style={{ height: ROW }}>
              {d.secretion && (
                <span data-row="sec" data-date={d.date}
                  className={`text-ink flex items-center justify-center rounded-[3px] text-[10px] font-bold ${d.secretion === "sticky" ? "bg-grid-strong" : d.secretion === "milky" ? "bg-accent/42" : "bg-accent"}`}
                  style={{ width: Math.max(1.5, Math.min(cw - 3, 16)), height: 14 }}>
                  {letters ? LETTER[d.secretion] : ""}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// A and B: the marker on top of a ReferenceLine, through its label.
function startMarker(p: LabelProps): ReactElement {
  const vb = p.viewBox as { x?: number; y?: number } | undefined;
  if (vb?.x == null || vb.y == null) return <g />;
  return <circle cx={vb.x} cy={vb.y - 8} r={4.5} fill="var(--color-accent)" stroke="var(--color-ink)" strokeWidth={1.5} />;
}

// ---- the page --------------------------------------------------------------

export default function RowsSpike() {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const days = useMemo(() => ALL_DAYS.slice(-RANGE), []);
  const segs = useMemo(() => runs(days), [days]);
  const rows: Row[] = useMemo(() => {
    const segOf = new Map<number, number>();
    segs.forEach((run, k) => run.forEach((i) => segOf.set(i, k)));
    return days.map((d, i) => {
      const v = d.value === null ? null : d.value / 100;
      const row: Row = { date: d.date, v, day: d };
      const k = segOf.get(i);
      if (k !== undefined && v !== null) row[`s${k}`] = v;
      return row;
    });
  }, [days, segs]);

  let lo = 3620;
  let hi = 3700;
  days.forEach((d) => {
    if (d.value === null) return;
    lo = Math.min(lo, Math.floor((d.value - 4) / 10) * 10);
    hi = Math.max(hi, Math.ceil((d.value + 4) / 10) * 10);
  });
  const ticks: number[] = [];
  for (let v = lo; v <= hi; v += 10) ticks.push(v / 100);

  const cw = (width - Y_W - RIGHT) / days.length;
  const { r } = density(cw);
  function dot(p: DotItemDotProps): ReactNode {
    const row = p.payload as Row;
    if (p.cx == null || p.cy == null || row.v === null) return null;
    return (
      <circle key={row.date} data-dot={row.date} cx={p.cx} cy={p.cy} r={r}
        className={row.day.disturbed ? "fill-sheet stroke-berry" : "fill-accent stroke-berry"}
        strokeWidth={row.day.disturbed ? 2 : 1.75} />
    );
  }

  const height = TOP + PLOT_H + (OPT === "B" ? GAP : ROWS_H);
  const starts = days.filter((d) => d.isStart);

  return (
    <main className="mx-auto max-w-md px-4 pb-16">
      <h1 className="pt-3 text-lg font-extrabold">
        Rows spike: option {OPT}, {days.length} days
      </h1>
      <p className="text-muted text-sm">
        {width}px wide · {cw.toFixed(2)}px per day
      </p>
      <div ref={box} id="chart" className="bg-sheet mt-2">
        {width > 0 && (
          <>
            <LineChart width={width} height={height} data={rows}
              margin={{ top: TOP, right: RIGHT, left: 0, bottom: OPT === "C" ? ROWS_H : OPT === "B" ? GAP : 0 }}>
              <XAxis dataKey="date" type="category" scale="band" hide={OPT !== "A"}
                interval={0} height={OPT === "A" ? ROWS_H : 0} tickLine={false} axisLine={false}
                tick={OPT === "A" ? <TickA days={days} /> : false} />
              <YAxis type="number" domain={[lo / 100, hi / 100]} ticks={ticks} width={Y_W}
                tickFormatter={(v: number) => v.toFixed(1)} axisLine={false} tickLine={false} interval={0}
                tick={{ fontSize: 11, fill: "var(--color-muted)" }} />
              {OPT !== "C" && (
                <ReferenceArea x1={TODAY} x2={TODAY} fill="var(--color-blush)" fillOpacity={1}
                  data-row="today" ifOverflow="visible" />
              )}
              {OPT === "C" && <RowsC days={days} />}
              <PlotPaper days={days} lo={lo} hi={hi} />
              {OPT !== "C" &&
                starts.map((d) => (
                  <ReferenceLine key={d.date} x={d.date} position="start"
                    stroke="var(--color-ink)" strokeOpacity={0.7} strokeDasharray="4 3"
                    ifOverflow="visible" label={startMarker} />
                ))}
              {segs.map((_, k) => (
                <Line key={`s${k}`} dataKey={`s${k}`} type="linear" connectNulls dot={false}
                  activeDot={false} isAnimationActive={false} stroke="var(--color-berry)" strokeWidth={2} />
              ))}
              <Line dataKey="v" stroke="none" dot={dot} activeDot={false} isAnimationActive={false} />
            </LineChart>
            {OPT === "B" && <RowsB days={days} width={width} />}
          </>
        )}
      </div>
    </main>
  );
}
