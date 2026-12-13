import { useEffect, useMemo, useState } from "react";
import { AppBar } from "../components/AppBar.tsx";
import { BackButton } from "../components/BackButton.tsx";
import { Button } from "../components/Button.tsx";
import { CycleBars } from "../components/CycleBars.tsx";
import { FormError } from "../components/Screen.tsx";
import { ApiError, fetchCycles } from "../lib/api.ts";
import { cyclesScreen, type CycleRow } from "../lib/cycleList.ts";
import type { CycleList } from "../lib/cyclePages.ts";
import {
  AVERAGE,
  CYCLE_LENGTH,
  EVERY_CYCLE,
  GRAPH,
  LATEST,
  LONGEST,
  SHORTEST,
  averageText,
  currentTitle,
  rowDates,
  rowLength,
  rowName,
  startedLine,
  statsNote,
} from "../lib/cyclesText.ts";
import { defaultWindow } from "../lib/graph.ts";
import { LOADING, RETRY, graphFailure } from "../lib/graphText.ts";
import { leave, navigate } from "../lib/router.ts";
import { HOME, graphPath } from "../lib/routes.ts";
import { useReadAgain } from "../lib/useReadAgain.ts";

// The Cycles screen (docs/design-brief.md §6.4, docs/spec-v1.md §10): the
// current cycle, the four statistics, the bar chart and the list. One
// request, GET /api/cycles, when the screen opens and again when the tab
// comes back into view. The server computes the statistics; cycleList.ts
// counts the current cycle's days from the device's date; cyclesText.ts
// words it all.
//
// "‹ Graph" goes back to the graph exactly as she left it. A row opens its
// cycle in Cycle view by pushing that address, so the phone's Back returns
// here.

type Props = {
  // The device's date (useToday).
  today: string;
  // The server says her setup is gone: the app reads her account again.
  onNotOnboarded: () => void;
};

type Read =
  | { state: "loading" }
  | { state: "ready"; list: CycleList }
  | { state: "failed"; message: string };

export function CyclesPage({ today, onNotOnboarded }: Props) {
  const [read, setRead] = useState<Read>({ state: "loading" });
  const readAgain = useReadAgain();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    fetchCycles().then(
      (list) => {
        if (current) setRead({ state: "ready", list });
      },
      (error: unknown) => {
        if (!current) return;
        const failure = graphFailure(
          error instanceof ApiError ? error : { status: -1 },
        );
        if (failure.kind === "notOnboarded") {
          onNotOnboarded();
        } else {
          setRead({ state: "failed", message: failure.message });
        }
      },
    );
    return () => {
      current = false;
    };
  }, [readAgain, attempt, onNotOnboarded]);

  const list = read.state === "ready" ? read.list : null;
  const screen = useMemo(
    () => (list === null ? null : cyclesScreen(list, today)),
    [list, today],
  );

  // Cycle view on this row's cycle, pushed. The page opens at its top: the
  // row may have been far down this one.
  const open = (row: CycleRow) => {
    navigate(
      graphPath(
        {
          view: "cycle",
          window: defaultWindow(today),
          custom: false,
          cycle: row.cycle,
          day: null,
        },
        today,
      ),
    );
    window.scrollTo(0, 0);
  };

  return (
    <main className="mx-auto max-w-md px-4 pb-10">
      <AppBar />
      <BackButton onClick={() => leave(HOME)}>{GRAPH}</BackButton>

      {screen === null || list === null ? (
        <div className="grid justify-items-start gap-3 pt-4">
          {read.state === "failed" ? (
            <>
              <FormError>{read.message}</FormError>
              <Button
                variant="secondary"
                onClick={() => setAttempt((n) => n + 1)}
              >
                {RETRY}
              </Button>
            </>
          ) : (
            <p className="text-muted">{LOADING}</p>
          )}
        </div>
      ) : (
        <>
          <div className="pt-1 pb-[22px]">
            <h1 className="text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.015em]">
              {currentTitle(screen.current)}
            </h1>
            {startedLine(screen.current) && (
              <p className="text-muted mt-1">{startedLine(screen.current)}</p>
            )}
          </div>

          <h2 className="mb-2.5 text-xl font-extrabold">{CYCLE_LENGTH}</h2>
          {list.stats !== null && (
            <dl className="border-rule grid grid-cols-4 border-y max-[361px]:grid-cols-2">
              {[
                [AVERAGE, averageText(list.stats.average_tenths)],
                [SHORTEST, String(list.stats.shortest)],
                [LONGEST, String(list.stats.longest)],
                [LATEST, String(list.stats.latest)],
              ].map(([name, value], i) => (
                <div
                  key={name}
                  className={`grid gap-0.5 pt-3.5 pb-3 ${i > 0 ? "border-rule border-l pl-3" : ""} ${
                    i === 2 ? "max-[361px]:border-l-0 max-[361px]:pl-0" : ""
                  } ${i >= 2 ? "border-rule max-[361px]:border-t" : ""}`}
                >
                  <dt className="text-muted text-xs">{name}</dt>
                  <dd className="text-[1.625rem] leading-[1.1] font-extrabold tracking-[-0.02em] tabular-nums">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <p className="text-muted mt-2.5 text-sm">{statsNote(list.stats)}</p>

          {screen.rows.length > 0 && (
            <>
              <h2 className="mt-[30px] mb-2.5 text-xl font-extrabold">
                {EVERY_CYCLE}
              </h2>
              {screen.bars.length > 0 && <CycleBars bars={screen.bars} />}
              <ul className="mt-2 grid">
                {screen.rows.map((row) => (
                  <li key={row.kind === "in_cycle" ? row.start : "unknown"}>
                    <button
                      type="button"
                      onClick={() => open(row)}
                      className="border-rule hover:bg-sheet grid min-h-14 w-full cursor-pointer grid-cols-[4.5rem_1fr_auto] items-center gap-2.5 border-b py-3.5 text-left"
                    >
                      <span className="font-extrabold">{rowName(row)}</span>
                      <span
                        className={`text-sm ${row.kind === "unknown" ? "text-muted font-medium" : ""}`}
                      >
                        {rowDates(row)}
                      </span>
                      <span
                        className={`text-right text-sm tabular-nums ${
                          row.kind === "unknown" || row.ongoing
                            ? "text-muted font-medium"
                            : "font-bold"
                        }`}
                      >
                        {rowLength(row)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </main>
  );
}
