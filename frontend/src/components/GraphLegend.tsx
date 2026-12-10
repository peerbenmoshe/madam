import type { ReactNode } from "react";
import {
  LEGEND_BLEEDING,
  LEGEND_CLEAR,
  LEGEND_GAP,
  LEGEND_GHOST,
  LEGEND_MILKY,
  LEGEND_OFF_SCALE,
  LEGEND_ON,
  LEGEND_RING,
  LEGEND_SPOTTING,
  LEGEND_START,
  LEGEND_STICKY,
  LEGEND_UNDER,
  SHOW_RAW,
  legendReading,
} from "../lib/graphText.ts";
import { SECRETION_LOOK } from "./Chart.tsx";
import { Switch } from "./Switch.tsx";

// What the graph's marks mean, each with a drawn sample, then the "Show raw
// readings" switch (docs/design-brief.md §6.1). The samples are the mock's
// (markSvg), drawn with the same classes as the chart. The raw reading's
// row shows only while raw readings do (AC-15). The home screen opens this
// from ⓘ; it is the panel only.

type Props = {
  // Her measurement time, "07:00", for the first row's words; null before
  // it has been read.
  fixedTime: string | null;
  showRaw: boolean;
  onShowRaw: (on: boolean) => void;
};

const LINE = "stroke-berry fill-none";

function Sample({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 34 20"
      aria-hidden="true"
      className="h-5 w-[34px] overflow-visible"
    >
      {children}
    </svg>
  );
}

function Row({ sample, children }: { sample: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[34px_1fr] items-center gap-2">
      <Sample>{sample}</Sample>
      <span>{children}</span>
    </div>
  );
}

// The cycle-start mark: a dashed line under a HotPink circle. The day
// popup's "Cycle 4 starts on this day." shows it too.
const START = (
  <>
    <line
      x1={17}
      x2={17}
      y1={4}
      y2={20}
      className="stroke-ink"
      strokeOpacity={0.7}
      strokeDasharray="4 3"
    />
    <circle
      cx={17}
      cy={4}
      r={4.5}
      className="fill-accent stroke-ink"
      strokeWidth={1.5}
    />
  </>
);

export function StartMark() {
  return <Sample>{START}</Sample>;
}

const dot = (cx: number, cy: number, r: number) => (
  <circle
    cx={cx}
    cy={cy}
    r={r}
    className="fill-accent stroke-berry"
    strokeWidth={1.75}
  />
);
const cell = (
  { className, opacity }: { className: string; opacity: number },
  letter: string,
) => (
  <>
    <rect
      x={9}
      y={3}
      width={16}
      height={14}
      rx={3}
      className={className}
      fillOpacity={opacity}
    />
    <text
      x={17}
      y={10.5}
      textAnchor="middle"
      dominantBaseline="central"
      className="fill-ink text-[10px] font-bold"
    >
      {letter}
    </text>
  </>
);

export function GraphLegend({ fixedTime, showRaw, onShowRaw }: Props) {
  return (
    <div className="border-rule bg-surface grid gap-2.5 rounded-[18px] border p-4 text-sm">
      <h2 className="font-bold">{LEGEND_ON}</h2>
      <Row
        sample={
          <>
            <line
              x1={2}
              x2={32}
              y1={10}
              y2={10}
              className={LINE}
              strokeWidth={2}
            />
            {dot(17, 10, 5.5)}
          </>
        }
      >
        {legendReading(fixedTime)}
      </Row>
      <Row
        sample={
          <>
            <line
              x1={2}
              x2={32}
              y1={14}
              y2={6}
              className={LINE}
              strokeWidth={2}
            />
            <circle
              cx={17}
              cy={4}
              r={5.5}
              className="fill-sheet stroke-berry"
              strokeWidth={2}
            />
          </>
        }
      >
        {LEGEND_RING}
      </Row>
      <Row
        sample={
          <>
            <line
              x1={3}
              x2={17}
              y1={18}
              y2={1}
              className={LINE}
              strokeWidth={2}
            />
            <path
              data-legend-marker=""
              d="M17,1 L23.5,13 L10.5,13 Z"
              className="fill-accent stroke-berry"
              strokeWidth={1.75}
              strokeLinejoin="round"
            />
          </>
        }
      >
        {LEGEND_OFF_SCALE}
      </Row>
      {showRaw && (
        <Row
          sample={
            <>
              <line
                x1={17}
                x2={17}
                y1={4}
                y2={15}
                className="stroke-berry"
                strokeOpacity={0.45}
                strokeDasharray="2 2"
              />
              <circle
                cx={17}
                cy={15}
                r={3.4}
                className="fill-berry"
                fillOpacity={0.38}
              />
              {dot(17, 4, 5)}
            </>
          }
        >
          {LEGEND_GHOST}
        </Row>
      )}
      <Row
        sample={
          <>
            <line
              x1={2}
              x2={11}
              y1={10}
              y2={10}
              className={LINE}
              strokeWidth={2}
            />
            {dot(11, 10, 4)}
            <line
              x1={23}
              x2={32}
              y1={10}
              y2={10}
              className={LINE}
              strokeWidth={2}
            />
            {dot(23, 10, 4)}
          </>
        }
      >
        {LEGEND_GAP}
      </Row>
      <Row sample={START}>{LEGEND_START}</Row>
      <hr className="border-rule my-0.5" />
      <h2 className="font-bold">{LEGEND_UNDER}</h2>
      <Row
        sample={
          <rect
            x={11}
            y={4}
            width={12}
            height={12}
            rx={3}
            className="fill-berry"
          />
        }
      >
        {LEGEND_BLEEDING}
      </Row>
      <Row sample={<circle cx={17} cy={10} r={3} className="fill-berry" />}>
        {LEGEND_SPOTTING}
      </Row>
      <Row sample={cell(SECRETION_LOOK.clear_stretchy, "C")}>
        {LEGEND_CLEAR}
      </Row>
      <Row sample={cell(SECRETION_LOOK.milky, "M")}>{LEGEND_MILKY}</Row>
      <Row sample={cell(SECRETION_LOOK.sticky, "S")}>{LEGEND_STICKY}</Row>
      <hr className="border-rule my-0.5" />
      <Switch label={SHOW_RAW} checked={showRaw} onChange={onShowRaw} />
    </div>
  );
}
