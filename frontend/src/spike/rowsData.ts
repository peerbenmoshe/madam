// SPIKE ONLY (branch spike/graph-rows, never merged). Made-up days for
// measuring the rows under the plot: 90 days ending 08/11/2026, "today".
// Shapes follow GET /api/days; nothing here is a rule.

export type Bleeding = "none" | "spotting" | "bleeding";
export type Secretion = "sticky" | "milky" | "clear" | null;

export type SpikeDay = {
  date: string;
  value: number | null; // hundredths of °C, as the API's "value"
  disturbed: boolean;
  cycleDay: string; // "1", "14", "?" or "" (outside any cycle)
  isStart: boolean;
  bleeding: Bleeding;
  secretion: Secretion;
  hasEntry: boolean;
};

export const TODAY = "2026-11-08";
const STARTS = ["2026-08-20", "2026-09-17", "2026-10-15"];
// No entry at all on these (a start lands on one: E13).
const MISSING = new Set(["2026-09-17", "2026-10-03", "2026-10-04", "2026-11-02"]);
const DISTURBED = new Set(["2026-10-21", "2026-11-05"]);

function iso(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

function build(): SpikeDay[] {
  const end = Date.UTC(2026, 10, 8);
  const out: SpikeDay[] = [];
  for (let i = 89; i >= 0; i--) {
    const date = iso(end - i * 86400000);
    const started = STARTS.filter((s) => s <= date);
    const start = started.at(-1);
    const cd = start
      ? Math.round((Date.parse(date) - Date.parse(start)) / 86400000) + 1
      : null;
    const missing = MISSING.has(date);
    // A plausible two-level curve with a little noise, all deterministic.
    const noise = ((i * 37) % 11) - 5;
    const value =
      missing || cd === null
        ? cd === null && !missing
          ? 3640 + noise
          : null
        : (cd >= 16 ? 3672 : 3640) + noise * 2;
    const bleeding: Bleeding =
      !missing && cd !== null && cd <= 4
        ? "bleeding"
        : !missing && cd === 5
          ? "spotting"
          : "none";
    const secretion: Secretion =
      missing || cd === null
        ? null
        : cd >= 9 && cd <= 11
          ? "sticky"
          : cd === 12 || cd === 13
            ? "milky"
            : cd === 14 || cd === 15
              ? "clear"
              : cd === 16
                ? "sticky"
                : null;
    out.push({
      date,
      value,
      disturbed: DISTURBED.has(date),
      cycleDay: cd === null ? "?" : String(cd),
      isStart: STARTS.includes(date),
      bleeding,
      secretion,
      hasEntry: !missing,
    });
  }
  return out;
}

export const ALL_DAYS = build();
