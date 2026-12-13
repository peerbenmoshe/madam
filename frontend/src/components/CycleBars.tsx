import { useMemo, useRef } from "react";
import { useWidth } from "./Chart.tsx";
import { BARS_HEIGHT, barChart } from "../lib/bars.ts";
import type { Bar } from "../lib/cycleList.ts";
import { BARS_LABEL, ONGOING, barValue } from "../lib/cyclesText.ts";
import { formatDate } from "../lib/date.ts";

// The Cycles screen's bar chart (docs/design-brief.md §6.4): one bar per
// cycle with a known start, the ongoing one faded and dashed. Our own SVG,
// not Recharts (docs/tech-stack.md §8): every position is bars.ts's, and
// this only draws it. Nothing on it is tapped; to a screen reader it is
// one image, because the list under it says every number.
export function CycleBars({ bars }: { bars: readonly Bar[] }) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const chart = useMemo(
    () => (width > 0 ? barChart(bars, width) : null),
    [bars, width],
  );

  // Positioned absolutely, as the graph's chart is, so that the drawing's
  // own width never holds the box open when the phone turns upright.
  return (
    <div ref={box} className="relative w-full" style={{ height: BARS_HEIGHT }}>
      {chart && (
        <svg
          role="img"
          aria-label={BARS_LABEL}
          width={chart.width}
          height={chart.height}
          viewBox={`0 0 ${chart.width} ${chart.height}`}
          className="absolute inset-0 block overflow-visible"
          data-bars={bars.length}
        >
          {chart.grid.map(({ value, y }) => (
            <g key={value}>
              <line
                x1={chart.plot.left}
                x2={chart.plot.right}
                y1={y}
                y2={y}
                className={value === 0 ? "stroke-grid-strong" : "stroke-grid"}
              />
              <text
                x={chart.plot.left - 6}
                y={y}
                textAnchor="end"
                dominantBaseline="central"
                className="fill-muted text-[11px] font-medium tabular-nums"
              >
                {value}
              </text>
            </g>
          ))}
          {chart.bars.map((b) => (
            <g key={b.start} data-bar={b.start}>
              <rect
                x={b.x}
                y={b.y}
                width={b.width}
                height={b.height}
                rx={b.radius}
                strokeWidth={b.stroke}
                strokeDasharray={b.ongoing ? "3 3" : undefined}
                // Faded by opacity, so the paint is still the token.
                fillOpacity={b.ongoing ? 0.3 : undefined}
                className="stroke-ink fill-accent"
              />
              {b.cut && <BreakMark x={b.centre} y={b.breakY} width={b.width} />}
              {b.value !== null && (
                <text
                  x={b.centre}
                  y={b.valueY}
                  textAnchor="middle"
                  // A halo of the page's white, so a gridline behind a
                  // value never strikes it through.
                  paintOrder="stroke"
                  strokeWidth={3}
                  className="fill-ink stroke-surface text-xs font-bold tabular-nums"
                  data-value
                >
                  {b.value === "ongoing" ? ONGOING : barValue(b.days)}
                </text>
              )}
              {b.date !== null && (
                <text
                  x={b.date.x}
                  y={chart.height - 8}
                  textAnchor={b.date.anchor}
                  className="fill-muted text-[11px] font-medium tabular-nums"
                  data-date
                >
                  {formatDate(b.start)}
                </text>
              )}
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}

// Two slanted ink lines across a bar, on a gap of the page's white: the
// bar is longer than the axis (design-brief §6.4).
function BreakMark({ x, y, width }: { x: number; y: number; width: number }) {
  const h = width / 2 + 2;
  return (
    <g data-break>
      <path
        d={`M${x - h} ${y + 4}L${x + h} ${y - 4}V${y + 1}L${x - h} ${y + 9}Z`}
        className="fill-surface"
      />
      <path
        d={`M${x - h} ${y + 4}L${x + h} ${y - 4}M${x - h} ${y + 9}L${x + h} ${y + 1}`}
        fill="none"
        strokeWidth={1.25}
        className="stroke-ink"
      />
    </g>
  );
}
