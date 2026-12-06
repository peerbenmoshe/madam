// Run by `npm test` (node --test). Plain JavaScript on purpose: importing
// "node:test" from TypeScript would need @types/node, a dependency this
// project doesn't have. Node strips the types from date.ts when loading it.

// A time zone 10 hours behind UTC, set before any Date exists. If the
// helpers ever went through local time, midnight UTC would be the evening
// before here, and every expectation below would be a day off.
process.env.TZ = "Pacific/Honolulu";

import assert from "node:assert/strict";
import { test } from "node:test";

const {
  EARLIEST_DATE,
  addDays,
  dateRangeProblem,
  daysBetween,
  formatDate,
  formatDateLong,
  todayISO,
} = await import("./date.ts");

test("the test really runs behind UTC", () => {
  assert.equal(new Date(Date.UTC(2026, 10, 8)).getDate(), 7);
});

test("formatDate is dd/mm/yyyy", () => {
  // The example in docs/spec-v1.md §3.
  assert.equal(formatDate("2026-11-08"), "08/11/2026");
  // Day first, not month first, and both padded.
  assert.equal(formatDate("2026-01-05"), "05/01/2026");
  assert.equal(formatDate("2026-12-31"), "31/12/2026");
  assert.equal(formatDate("2024-02-29"), "29/02/2024");
  assert.equal(formatDate("0099-03-01"), "01/03/0099");
});

test("formatDateLong puts the weekday first", () => {
  // The example in docs/design-brief.md §7.
  assert.equal(formatDateLong("2026-11-08"), "Sunday 08/11/2026");
  const week = [
    ["2026-11-08", "Sunday"],
    ["2026-11-09", "Monday"],
    ["2026-11-10", "Tuesday"],
    ["2026-11-11", "Wednesday"],
    ["2026-11-12", "Thursday"],
    ["2026-11-13", "Friday"],
    ["2026-11-14", "Saturday"],
  ];
  for (const [iso, weekday] of week) {
    assert.equal(formatDateLong(iso), `${weekday} ${formatDate(iso)}`);
  }
  // Across a year's end and a leap day.
  assert.equal(formatDateLong("2027-01-01"), "Friday 01/01/2027");
  assert.equal(formatDateLong("2024-02-29"), "Thursday 29/02/2024");
});

test("anything that isn't a real YYYY-MM-DD date throws", () => {
  const bad = [
    "",
    "08/11/2026",
    "2026-11-8",
    "2026-1-08",
    "26-11-08",
    "2026-11-08T00:00:00Z",
    " 2026-11-08",
    "2026-13-01",
    "2026-00-10",
    "2026-11-00",
    "2026-11-31",
    "2026-02-29",
    "2026-02-30",
  ];
  for (const value of bad) {
    assert.throws(
      () => formatDate(value),
      RangeError,
      `formatDate("${value}")`,
    );
    assert.throws(
      () => formatDateLong(value),
      RangeError,
      `formatDateLong("${value}")`,
    );
  }
});

test("dateRangeProblem allows the limits themselves and everything between", () => {
  const min = "2026-01-01";
  const max = "2026-11-12";
  for (const iso of ["2026-01-01", "2026-06-15", "2026-11-12"]) {
    assert.equal(dateRangeProblem(iso, min, max), null, iso);
  }
  // No limits, or one: nothing beyond it is checked.
  assert.equal(dateRangeProblem("2099-01-01"), null);
  assert.equal(dateRangeProblem("1999-01-01", undefined, max), null);
  assert.equal(dateRangeProblem("2099-01-01", min), null);
});

test("dateRangeProblem refuses a date outside the limits, and says the rule", () => {
  const min = "2026-01-01";
  const max = "2026-11-12";
  const both = "Pick a date from 01/01/2026 to 12/11/2026.";
  // One day past either end.
  assert.equal(dateRangeProblem("2026-11-13", min, max), both);
  assert.equal(dateRangeProblem("2025-12-31", min, max), both);
  // "No future dates" is a max alone. A later month with a smaller day
  // number: the whole date is compared, not the day.
  assert.equal(
    dateRangeProblem("2026-12-02", undefined, max),
    "Pick a date up to 12/11/2026.",
  );
  assert.equal(
    dateRangeProblem("2027-01-01", undefined, max),
    "Pick a date up to 12/11/2026.",
  );
  assert.equal(
    dateRangeProblem("2025-12-31", min),
    "Pick 01/01/2026 or a later date.",
  );
});

test("dateRangeProblem throws on something that isn't a date", () => {
  assert.throws(() => dateRangeProblem("tomorrow", "2026-01-01"), RangeError);
  assert.throws(
    () => dateRangeProblem("", undefined, "2026-11-12"),
    RangeError,
  );
});

// The tests run in Honolulu (UTC-10, set at the top), so the device's date
// and the UTC date differ for ten hours of every day.
test("todayISO is the date on the device's own calendar, not the UTC date", () => {
  // 19:00 on the 13th in Honolulu is already 05:00 on the 14th in UTC.
  assert.equal(todayISO(new Date(Date.UTC(2026, 10, 14, 5, 0))), "2026-11-13");
  // One minute either side of the device's midnight.
  assert.equal(todayISO(new Date(2026, 10, 13, 23, 59)), "2026-11-13");
  assert.equal(todayISO(new Date(2026, 10, 14, 0, 0)), "2026-11-14");
  // Padded, and across a year's end.
  assert.equal(todayISO(new Date(2026, 0, 5, 12, 0)), "2026-01-05");
  assert.equal(todayISO(new Date(2026, 11, 31, 23, 59)), "2026-12-31");
});

test("todayISO without an argument is a real date", () => {
  assert.match(todayISO(), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(formatDate(todayISO()).length, 10);
});

test("the floor is 1 January 2000, as on the server", () => {
  assert.equal(EARLIEST_DATE, "2000-01-01");
});

test("addDays steps across months, years and leap days", () => {
  assert.equal(addDays("2026-11-08", 1), "2026-11-09");
  assert.equal(addDays("2026-11-08", 0), "2026-11-08");
  assert.equal(addDays("2026-11-08", -13), "2026-10-26"); // the default window
  assert.equal(addDays("2026-10-31", 1), "2026-11-01");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2027-01-01", -1), "2026-12-31");
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
  assert.equal(addDays("2025-02-28", 1), "2025-03-01");
  assert.equal(addDays("2024-03-01", -1), "2024-02-29");
  assert.equal(addDays("2026-08-11", 89), "2026-11-08"); // 90 days
  // Israel's clocks go back on 25/10/2026; a calendar day doesn't care.
  assert.equal(addDays("2026-10-24", 2), "2026-10-26");
  assert.equal(addDays("0099-12-31", 1), "0100-01-01");
});

test("daysBetween counts whole days, signed", () => {
  assert.equal(daysBetween("2026-11-01", "2026-11-08"), 7);
  assert.equal(daysBetween("2026-11-08", "2026-11-01"), -7);
  assert.equal(daysBetween("2026-11-08", "2026-11-08"), 0);
  assert.equal(daysBetween("2024-02-01", "2024-03-01"), 29); // leap year
  assert.equal(daysBetween("2025-02-01", "2025-03-01"), 28);
  assert.equal(daysBetween("2026-08-11", "2026-11-08"), 89);
  assert.equal(daysBetween("2025-12-31", "2026-01-01"), 1);
  for (const n of [-400, -1, 0, 1, 59, 366]) {
    assert.equal(daysBetween("2026-11-08", addDays("2026-11-08", n)), n);
  }
});

test("addDays and daysBetween throw on a date that isn't one", () => {
  assert.throws(() => addDays("2026-02-30", 1), RangeError);
  assert.throws(() => daysBetween("2026-11-08", "08/11/2026"), RangeError);
});
