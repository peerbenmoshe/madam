// The temperature line's runs (docs/fam-rules.md §7; vectors L1–L9 in
// §12.14, tested in segments.test.mjs). The line is the one thing the page
// works out itself (docs/tech-stack.md §1.3): which readings it joins.
//
// Two kinds of hole:
//   - a day without a temperature (no entry, or an entry without one, tags
//     or not) ends the run: the line stops there and never crosses it;
//   - a disturbed reading is stepped over: it is drawn as a ring, and the
//     run goes on to the next reading.
//
// Recharts can't draw both with one line (connectNulls is all or nothing),
// so the chart draws one <Line connectNulls> per run. Inside a run the
// only blanks are the disturbed days, which is what connectNulls joins.

// What the line reads of one day: the shape of a day in GET /api/days.
export type LineDay = {
  entry: { reading: unknown; disturbed: boolean } | null;
};

// lineRuns returns the lines to draw, each as the indexes of the days it
// passes through, in order. A run of a single reading is no line (L7), so
// it isn't returned; its dot is drawn anyway. The window's first day has
// nothing before it: the line never enters from outside (L8).
export function lineRuns(days: readonly LineDay[]): number[][] {
  const runs: number[][] = [];
  let run: number[] = [];
  const end = () => {
    if (run.length > 1) {
      runs.push(run);
    }
    run = [];
  };
  days.forEach((day, i) => {
    if (day.entry === null || day.entry.reading === null) {
      // No temperature, whatever the tags say (L9): a gap.
      end();
    } else if (!day.entry.disturbed) {
      run.push(i);
    }
    // A disturbed reading: stepped over, and the run stays open.
  });
  end();
  return runs;
}
