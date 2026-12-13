import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  DefaultZIndexes,
  Line,
  LineChart,
  XAxis,
  YAxis,
  ZIndexLayer,
  usePlotArea,
  useXAxisScale,
  useYAxisScale,
} from "recharts";
import {
  SELECTED_GROWTH,
  axisFor,
  axisLabels,
  cycleMarks,
  dateLabels,
  dayForColumn,
  density,
  offScale,
  onScale,
  type Axis,
  type Range,
  type RangeDay,
} from "../lib/graph.ts";
import {
  CHART_LABEL,
  ROW_LABELS,
  SECRETION_LETTERS,
  columnLabel,
  cycleDayText,
  offScaleText,
  unitSymbol,
} from "../lib/graphText.ts";
import { lineRuns } from "../lib/segments.ts";

// The graph (docs/design-brief.md §6.1): her temperatures on chart paper,
// with the paper chart's rows under them, one column per day. Everything
// is drawn in one SVG (the rows spike's option C, picked by Pe'er): Recharts
// lays out the plot and draws the line's runs, and our own pieces draw the
// rest from its plot area and scales, so a row's mark sits exactly under
// its day's dot.
//
// Layers, bottom to top: today's and the selected day's columns, the paper,
// the rows and the cycle starts; the line (Recharts, 400); the dots, rings,
// off-scale markers and raw readings (600); the tap targets (above
// everything).
//
// It draws what the server sent and computes nothing about her cycle or
// her temperatures (docs/tech-stack.md §1.3): only where to put them.

type Props = {
  range: Range;
  // The device's date: its column is shaded.
  today: string;
  // "Show raw readings": the raw value of each adjusted reading as a ghost.
  showRaw: boolean;
  // The day the popup is open on: shaded, and its dot larger.
  selected: string | null;
  // A column was tapped, or chosen with Enter or Space: the date it opens.
  onOpen: (date: string) => void;
  // Never fewer columns than this: the spare ones, after the last day, are
  // empty paper with no date, no label and no tap. Cycle view's, so a new
  // cycle fills up from the left (docs/design-brief.md §6.1).
  minColumns?: number;
  // A day whose column should take the focus once it is drawn (the popup
  // closed on it), then onFocused. Optional: /design has no popup.
  focusDate?: string | null;
  onFocused?: () => void;
};

// The mock's geometry (docs/design/mock.html, renderChart).
const TOP = 18;
const PLOT_HEIGHT = 236;
const GAP = 8;
const ROW = 21;
const ROWS = GAP + ROW * 4 + 2;
const Y_AXIS = 60;
const RIGHT = 4;
export const CHART_HEIGHT = TOP + PLOT_HEIGHT + ROWS;

// The secretion row's cells, also the legend's samples: pink for the two
// fertile kinds, grey for sticky (docs/design-brief.md §6.1).
export const SECRETION_LOOK = {
  clear_stretchy: { className: "fill-accent", opacity: 1 },
  milky: { className: "fill-accent", opacity: 0.42 },
  sticky: { className: "fill-muted", opacity: 0.35 },
} as const;

const LINE = "var(--color-berry)";
const MUTED = "var(--color-muted)";

// One point per day for Recharts: in degrees, as the Y axis is. s0, s1, …
// hold the value only on the days of that run of the line.
// Its date is the column's name on the X axis; a spare column has a made-up
// one and no value.
type Point = {
  date: string;
  [run: `s${number}`]: number | undefined;
};

// useWidth is an element's width, again whenever it changes. The Cycles
// screen's bar chart (CycleBars.tsx) uses it too.
export function useWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    setWidth(element.clientWidth);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

const degrees = (hundredths: number) => hundredths / 100;

export function Chart({
  range,
  today,
  showRaw,
  selected,
  onOpen,
  minColumns = 0,
  focusDate = null,
  onFocused,
}: Props) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const { days, unit } = range;

  const axis = useMemo(() => axisFor(days, unit), [days, unit]);
  const runs = useMemo(() => lineRuns(days), [days]);
  const points = useMemo(() => {
    const runOf = new Map<number, number>();
    runs.forEach((run, k) => run.forEach((i) => runOf.set(i, k)));
    const own = days.map((day, i): Point => {
      const point: Point = { date: day.date };
      const k = runOf.get(i);
      const reading = day.entry?.reading;
      if (k !== undefined && reading) {
        // Clamped, so the line runs to an off-scale marker's tip.
        point[`s${k}`] = degrees(onScale(reading.value, axis));
      }
      return point;
    });
    const spare = Math.max(0, minColumns - days.length);
    return [
      ...own,
      ...Array.from({ length: spare }, (_, i) => ({ date: `spare-${i}` })),
    ];
  }, [days, runs, axis, minColumns]);
  const columns = useMemo(() => points.map((p) => p.date), [points]);
  const ticks = useMemo(
    () => axisLabels(axis, PLOT_HEIGHT).map(degrees),
    [axis],
  );

  // The box takes the width its parent gives it, and the drawing follows.
  // The drawing is positioned absolutely so that its own width never
  // counts: in a grid or a flex row the box could otherwise never become
  // narrower than the last drawing, and turning a phone back upright would
  // leave the chart too wide (measured on /design). React sets the height
  // through the DOM, which the CSP allows.
  return (
    <div ref={box} className="relative w-full" style={{ height: CHART_HEIGHT }}>
      {width > 0 && (
        <div className="absolute inset-0">
          <LineChart
            width={width}
            height={CHART_HEIGHT}
            data={points}
            margin={{ top: TOP, right: RIGHT, left: 0, bottom: ROWS }}
            // Our own columns are the chart's keyboard and screen-reader
            // way in; Recharts' would be a second tab stop.
            accessibilityLayer={false}
          >
            <XAxis dataKey="date" type="category" scale="band" hide />
            <YAxis
              type="number"
              domain={[degrees(axis.lo), degrees(axis.hi)]}
              // Our domain, as given, without looking at the data: without
              // this, a window with no reading at all has no Y scale, and
              // nothing in the chart is drawn (recharts 3.10.1,
              // util/isDomainSpecifiedByUser.js). The domain already holds
              // every value (axisFor), so it changes nothing else.
              // Every point is inside it: an off-scale value is drawn
              // at its edge (onScale).
              allowDataOverflow
              ticks={ticks}
              // Every tick: Recharts drops one that would cross the SVG's
              // edge otherwise (measured in the rows spike).
              interval={0}
              width={Y_AXIS}
              tickFormatter={(v: number) => v.toFixed(1)}
              axisLine={false}
              tickLine={false}
              tick={{ fill: MUTED, fontSize: 11 }}
            />
            <Paper
              days={days}
              columns={columns}
              axis={axis}
              unit={unit}
              today={today}
              selected={selected}
            />
            {runs.map((_, k) => (
              <Line
                key={k}
                dataKey={`s${k}`}
                type="linear"
                connectNulls
                dot={false}
                activeDot={false}
                isAnimationActive={false}
                stroke={LINE}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
            <ZIndexLayer zIndex={DefaultZIndexes.scatter}>
              <Marks
                days={days}
                columns={columns}
                axis={axis}
                showRaw={showRaw}
                selected={selected}
              />
            </ZIndexLayer>
            <ZIndexLayer zIndex={DefaultZIndexes.label + 100}>
              <Columns
                days={days}
                columns={columns}
                unit={unit}
                selected={selected}
                onOpen={onOpen}
                focusDate={focusDate}
                onFocused={onFocused}
              />
            </ZIndexLayer>
          </LineChart>
        </div>
      )}
    </div>
  );
}

// Where the plot is, and where a day's column starts and has its middle.
// names are the X axis's: every day's date, then the spare columns'.
function useColumns(names: readonly string[]) {
  const plot = usePlotArea();
  const x = useXAxisScale();
  if (!plot || !x || names.length === 0) {
    return null;
  }
  const width = plot.width / names.length;
  return {
    plot,
    width,
    rowsTop: plot.y + plot.height + GAP,
    start: (date: string) => x(date, { position: "start" }) ?? 0,
    middle: (date: string) => x(date, { position: "middle" }) ?? 0,
  };
}

// Under the line: the shaded columns, the paper, the rows and the starts.
function Paper({
  days,
  columns: names,
  axis,
  unit,
  today,
  selected,
}: {
  days: readonly RangeDay[];
  columns: readonly string[];
  axis: Axis;
  unit: Range["unit"];
  today: string;
  selected: string | null;
}) {
  const columns = useColumns(names);
  const y = useYAxisScale();
  if (!columns || !y) {
    return null;
  }
  const { plot, width, rowsTop, start, middle } = columns;
  const left = plot.x;
  const right = plot.x + plot.width;
  const bottom = rowsTop + ROW * 4;
  const look = density(width);
  // A label's centre: its column's, unless it would pass the phone's edge
  // there (three digits on a narrow last column), and then as far left as it
  // needs. A digit is 7px wide at 11px.
  const edge = right + RIGHT;
  const labelAt = (cx: number, text: string) =>
    Math.min(cx, edge - (text.length * 7) / 2);
  const dates = dateLabels(days.length, width);
  const cycles = cycleMarks(
    days.map((d) => d.cycle),
    width,
  );
  const row = (r: number) => rowsTop + ROW * (r + 0.5);
  const out: ReactNode[] = [];

  // The shaded columns, through the plot and the rows.
  for (const day of days) {
    if (day.date === today) {
      out.push(
        <rect
          key="today"
          x={start(day.date)}
          y={plot.y}
          width={width}
          height={bottom - plot.y}
          className="fill-blush"
        />,
      );
    }
    if (day.date === selected) {
      out.push(
        <rect
          key="selected"
          data-selected={day.date}
          x={start(day.date)}
          y={plot.y}
          width={width}
          height={bottom - plot.y}
          className="fill-accent"
          fillOpacity={0.2}
        />,
      );
    }
  }

  // The paper: a fine line every half step, a heavier one every step.
  const half = axis.step / 2;
  for (let v = axis.lo; v <= axis.hi; v += half) {
    const at = y(degrees(v)) ?? 0;
    out.push(
      <line
        key={`h${v}`}
        x1={left}
        x2={right}
        y1={at}
        y2={at}
        className={
          (v - axis.lo) % axis.step === 0 ? "stroke-grid-strong" : "stroke-grid"
        }
      />,
    );
  }
  out.push(
    <text
      key="unit"
      x={left - 7}
      y={plot.y - 10}
      textAnchor="end"
      dominantBaseline="central"
      className="fill-muted text-[11px] font-medium"
    >
      {unitSymbol(unit)}
    </text>,
  );
  if (look.columnLines) {
    [...names.map(start), right].forEach((at, i) => {
      out.push(
        <line
          key={`v${i}`}
          x1={at}
          x2={at}
          y1={plot.y}
          y2={plot.y + plot.height}
          className="stroke-grid"
        />,
        <line
          key={`rv${i}`}
          x1={at}
          x2={at}
          y1={rowsTop}
          y2={bottom}
          className="stroke-grid"
        />,
      );
    });
  }

  // The rows' paper and names.
  for (let r = 0; r <= 4; r++) {
    const at = rowsTop + r * ROW;
    out.push(
      <line
        key={`r${r}`}
        x1={left}
        x2={right}
        y1={at}
        y2={at}
        className={r === 0 || r === 4 ? "stroke-grid-strong" : "stroke-grid"}
      />,
    );
  }
  ROW_LABELS.forEach((label, r) => {
    out.push(
      <text
        key={label}
        x={left - 7}
        y={row(r)}
        textAnchor="end"
        dominantBaseline="central"
        className="fill-muted text-[10.5px] font-medium"
      >
        {label}
      </text>,
    );
  });

  // Each day's four rows.
  days.forEach((day, i) => {
    const cx = middle(day.date);
    if (dates[i]) {
      const date = String(Number(day.date.slice(8)));
      out.push(
        <text
          key={`d${i}`}
          data-row="date"
          data-date={day.date}
          x={labelAt(cx, date)}
          y={row(0)}
          textAnchor="middle"
          dominantBaseline="central"
          className={`text-[11px] tabular-nums ${day.date === today ? "fill-ink font-extrabold" : "fill-muted font-medium"}`}
        >
          {date}
        </text>,
      );
    }
    if (cycles[i] === "one") {
      out.push(
        <g key={`c${i}`} data-row="day" data-date={day.date}>
          <circle
            cx={cx}
            cy={row(1)}
            r={Math.max(6, Math.min(8.5, width / 2 - 1))}
            className="fill-accent stroke-ink"
            strokeWidth={1}
          />
          <text
            x={cx}
            y={row(1)}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-ink text-[11px] font-extrabold"
          >
            1
          </text>
        </g>,
      );
    } else if (cycles[i] === "label") {
      out.push(
        <text
          key={`c${i}`}
          data-row="day"
          data-date={day.date}
          x={labelAt(cx, cycleDayText(day.cycle))}
          y={row(1)}
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-muted text-[11px] font-medium tabular-nums"
        >
          {cycleDayText(day.cycle)}
        </text>,
      );
    }
    const entry = day.entry;
    if (entry?.bleeding === "bleeding") {
      const w = Math.max(1.5, Math.min(width - 4, 13));
      out.push(
        <rect
          key={`b${i}`}
          data-row="bleeding"
          data-date={day.date}
          x={cx - w / 2}
          y={row(2) - 6}
          width={w}
          height={12}
          rx={Math.min(3, w / 2)}
          className="fill-berry"
        />,
      );
    } else if (entry?.bleeding === "spotting") {
      out.push(
        <circle
          key={`b${i}`}
          data-row="spotting"
          data-date={day.date}
          cx={cx}
          cy={row(2)}
          r={Math.max(1.2, Math.min(3, width / 3))}
          className="fill-berry"
        />,
      );
    }
    const secretion = entry?.secretion_category;
    if (secretion) {
      const w = Math.max(1.5, Math.min(width - 3, 16));
      out.push(
        <rect
          key={`s${i}`}
          data-row="secretion"
          data-date={day.date}
          x={cx - w / 2}
          y={row(3) - 7}
          width={w}
          height={14}
          rx={Math.min(3, w / 2)}
          className={SECRETION_LOOK[secretion].className}
          fillOpacity={SECRETION_LOOK[secretion].opacity}
        />,
      );
      if (look.letters) {
        out.push(
          <text
            key={`l${i}`}
            x={cx}
            y={row(3) + 0.5}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-ink text-[10px] font-bold"
          >
            {SECRETION_LETTERS[secretion]}
          </text>,
        );
      }
    }
  });

  // The cycle starts: a dashed line at the left edge of day 1, through the
  // plot and the rows, with a marker on top.
  for (const day of days) {
    if (!day.is_start) {
      continue;
    }
    const at = start(day.date);
    out.push(
      <g key={`start${day.date}`} data-start={day.date}>
        <line
          x1={at}
          x2={at}
          y1={plot.y - 4}
          y2={bottom}
          className="stroke-ink"
          strokeOpacity={0.7}
          strokeDasharray="4 3"
        />
        <circle
          cx={at}
          cy={plot.y - 8}
          r={4.5}
          className="fill-accent stroke-ink"
          strokeWidth={1.5}
        />
      </g>,
    );
  }
  return <g aria-hidden="true">{out}</g>;
}

// Over the line: raw readings (when shown), then the dots and rings, and
// the off-scale markers in their place.
function Marks({
  days,
  columns: names,
  axis,
  showRaw,
  selected,
}: {
  days: readonly RangeDay[];
  columns: readonly string[];
  axis: Axis;
  showRaw: boolean;
  selected: string | null;
}) {
  const columns = useColumns(names);
  const y = useYAxisScale();
  if (!columns || !y) {
    return null;
  }
  const look = density(columns.width);
  const ghosts: ReactNode[] = [];
  const dots: ReactNode[] = [];
  for (const day of days) {
    const reading = day.entry?.reading;
    if (!reading) {
      continue;
    }
    const cx = columns.middle(day.date);
    const cy = y(degrees(onScale(reading.value, axis))) ?? 0;
    // A raw reading off the scale isn't drawn: at the edge, it would read
    // as the marker.
    if (showRaw && reading.adjusted && !offScale(reading.raw, axis)) {
      const rawY = y(degrees(reading.raw)) ?? 0;
      ghosts.push(
        <g key={day.date} data-ghost={day.date}>
          <line
            x1={cx}
            x2={cx}
            y1={rawY}
            y2={cy}
            className="stroke-berry"
            strokeOpacity={0.45}
            strokeDasharray="2 2"
          />
          <circle
            cx={cx}
            cy={rawY}
            r={look.ghost}
            className="fill-berry"
            fillOpacity={0.38}
          />
        </g>,
      );
    }
    const ring = day.entry?.disturbed === true;
    const r = day.date === selected ? look.dot + SELECTED_GROWTH : look.dot;
    const className = ring
      ? "fill-sheet stroke-berry"
      : "fill-accent stroke-berry";
    const strokeWidth = ring ? 2 : 1.75;
    const off = offScale(reading.value, axis);
    if (off) {
      dots.push(
        <OffScale
          key={day.date}
          date={day.date}
          off={off}
          ring={ring}
          cx={cx}
          edge={cy}
          r={r}
          value={look.values ? offScaleText(reading.value) : null}
          className={className}
          strokeWidth={strokeWidth}
        />,
      );
      continue;
    }
    dots.push(
      <circle
        key={day.date}
        data-dot={day.date}
        data-ring={ring || undefined}
        cx={cx}
        cy={cy}
        r={r}
        className={className}
        strokeWidth={strokeWidth}
      />,
    );
  }
  return (
    <g aria-hidden="true">
      {ghosts}
      {dots}
    </g>
  );
}

// A reading off the scale (a fever): an arrowhead inside the plot, its tip
// on the edge, pointing out, as large as the dot it replaces. From 17px a
// column its value is written just inside it, on a halo of the sheet, so
// the line and the paper don't run through the digits. Its column's tap
// target is a day's like any other: the popup shows the real reading.
function OffScale({
  date,
  off,
  ring,
  cx,
  edge,
  r,
  value,
  className,
  strokeWidth,
}: {
  date: string;
  off: "above" | "below";
  ring: boolean;
  cx: number;
  edge: number;
  r: number;
  value: string | null;
  className: string;
  strokeWidth: number;
}) {
  // Inward: down from the top edge, up from the bottom one.
  const inward = off === "above" ? 1 : -1;
  const half = r + 1;
  const base = edge + inward * (2 * r + 1);
  return (
    <g data-marker={date} data-off={off} data-ring={ring || undefined}>
      <path
        d={`M${cx},${edge} L${cx + half},${base} L${cx - half},${base} Z`}
        className={className}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      {value !== null && (
        <text
          x={cx}
          y={base + inward * 9}
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-berry stroke-sheet text-[10px] font-bold"
          strokeWidth={3}
          paintOrder="stroke"
        >
          {value}
        </text>
      )}
    </g>
  );
}

// The tap targets: one full-height column per day, each with its own
// handler (never Recharts' active index, which is a tap behind on touch:
// CLAUDE.md). For the keyboard the chart is one tab stop: ← and → move
// between columns, Home and End go to the ends, Enter and Space open.
// When the popup closes, its day's column takes the focus back.
function Columns({
  days,
  columns: names,
  unit,
  selected,
  onOpen,
  focusDate,
  onFocused,
}: {
  days: readonly RangeDay[];
  columns: readonly string[];
  unit: Range["unit"];
  selected: string | null;
  onOpen: (date: string) => void;
  focusDate: string | null;
  onFocused?: () => void;
}) {
  const columns = useColumns(names);
  const group = useRef<SVGGElement>(null);
  const selectedIndex = days.findIndex((d) => d.date === selected);
  const [focused, setFocused] = useState(
    selectedIndex >= 0 ? selectedIndex : days.length - 1,
  );
  // Once the columns are drawn: they come a render after the chart.
  const drawn = columns !== null;
  useEffect(() => {
    if (!drawn || focusDate === null) {
      return;
    }
    group.current
      ?.querySelector<SVGRectElement>(`[data-date="${focusDate}"]`)
      ?.focus();
    onFocused?.();
  }, [drawn, focusDate, onFocused]);
  if (!columns) {
    return null;
  }
  const { plot, width, rowsTop, start } = columns;
  const current = Math.min(focused, days.length - 1);
  const open = (i: number) => onOpen(dayForColumn(i, days, width));

  function onKeyDown(event: KeyboardEvent<SVGGElement>) {
    const moves: Record<string, number> = {
      ArrowLeft: current - 1,
      ArrowRight: current + 1,
      Home: 0,
      End: days.length - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      const next = Math.max(0, Math.min(days.length - 1, moves[event.key]));
      setFocused(next);
      group.current
        ?.querySelector<SVGRectElement>(`[data-column="${next}"]`)
        ?.focus();
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open(current);
    }
  }

  return (
    <g ref={group} role="group" aria-label={CHART_LABEL} onKeyDown={onKeyDown}>
      {days.map((day, i) => (
        <rect
          key={day.date}
          data-column={i}
          data-date={day.date}
          x={start(day.date)}
          y={plot.y}
          width={width}
          height={rowsTop + ROW * 4 - plot.y}
          role="button"
          aria-label={columnLabel(day, unit)}
          tabIndex={i === current ? 0 : -1}
          onFocus={() => setFocused(i)}
          onClick={() => open(i)}
          className="focus-visible:stroke-berry cursor-pointer fill-transparent outline-none focus-visible:stroke-2"
        />
      ))}
    </g>
  );
}
