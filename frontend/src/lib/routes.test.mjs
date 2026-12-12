// Run by `npm test`. Plain JavaScript for the reason given in date.test.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";

const { HOME, dayOfPath, dayPath } = await import("./routes.ts");
const { isDate } = await import("./date.ts");

const TODAY = "2026-11-15";

test("a day's address is /day/ and its date", () => {
  assert.equal(dayPath("2026-11-15"), "/day/2026-11-15");
  assert.equal(HOME, "/");
});

test("dayOfPath reads a day's address back", () => {
  assert.equal(dayOfPath("/day/2026-11-15", TODAY), "2026-11-15"); // today
  assert.equal(dayOfPath("/day/2026-11-14", TODAY), "2026-11-14");
  assert.equal(dayOfPath("/day/2020-02-29", TODAY), "2020-02-29"); // a leap day
  assert.equal(dayOfPath("/day/2000-01-01", TODAY), "2000-01-01"); // the floor
  assert.equal(dayOfPath(dayPath("2026-01-01"), TODAY), "2026-01-01");
});

test("dayOfPath answers null for a day the page may not open", () => {
  const closed = [
    "/day/2026-11-16", // tomorrow
    "/day/2027-01-01",
    "/day/1999-12-31", // before the floor
    "/day/0002-11-15",
    "/day/2026-02-30", // no such date
    "/day/2026-13-01",
    "/day/2025-02-29", // not a leap year
  ];
  for (const path of closed) {
    assert.equal(dayOfPath(path, TODAY), null, path);
  }
});

test("dayOfPath answers null for anything that isn't a day's address", () => {
  const others = [
    "/",
    "/day",
    "/day/",
    "/day/today",
    "/day/2026-11-15/",
    "/day/2026-11-15/edit",
    "/day/2026-11-5",
    "/day/15-11-2026",
    "/day/2026-11-15T00:00:00Z",
    "/days/2026-11-15",
    "/api/days/2026-11-15",
    "/day/２０２６-11-15", // full-width digits
    "/day/2026-11-15?x=1",
    "/DAY/2026-11-15",
    "",
  ];
  for (const path of others) {
    assert.equal(dayOfPath(path, TODAY), null, JSON.stringify(path));
  }
});

test("what counts as today moves with the device's date", () => {
  assert.equal(dayOfPath("/day/2026-11-15", "2026-11-14"), null);
  assert.equal(dayOfPath("/day/2026-11-15", "2026-11-15"), "2026-11-15");
});

test("isDate says whether text is a real date, and never throws", () => {
  for (const good of ["2026-11-15", "2024-02-29", "2000-01-01", "0002-11-01"]) {
    assert.equal(isDate(good), true, good);
  }
  for (const bad of [
    "2026-02-30",
    "2026-13-01",
    "2026-2-3",
    "",
    "today",
    "2026-11-15 ",
  ]) {
    assert.equal(isDate(bad), false, JSON.stringify(bad));
  }
});

// ---- the graph's address ----

const { graphOfAddress, graphPath } = await import("./routes.ts");

const G_TODAY = "2026-11-08";
const at = (from, to, custom = false, day = null) => ({
  view: "dates",
  window: { from, to },
  custom,
  cycle: null,
  day,
});
const DEFAULT = at("2026-10-26", G_TODAY);

test("graphPath writes only what differs from the default", () => {
  assert.equal(graphPath(DEFAULT, G_TODAY), "/");
  assert.equal(graphPath(at("2026-10-10", G_TODAY), G_TODAY), "/?days=30");
  assert.equal(graphPath(at("2026-11-02", G_TODAY), G_TODAY), "/?days=7");
  // Paged back: the length and the end, even for 14 days.
  assert.equal(
    graphPath(at("2026-10-12", "2026-10-25"), G_TODAY),
    "/?days=14&to=2026-10-25",
  );
  // Custom: always both ends, even ending today and 14 days long.
  assert.equal(
    graphPath(at("2026-10-26", G_TODAY, true), G_TODAY),
    "/?from=2026-10-26&to=2026-11-08",
  );
  // The popup's day comes last.
  assert.equal(
    graphPath(at("2026-10-26", G_TODAY, false, "2026-11-05"), G_TODAY),
    "/?day=2026-11-05",
  );
  assert.equal(
    graphPath(at("2026-10-01", "2026-10-30", true, "2026-10-05"), G_TODAY),
    "/?from=2026-10-01&to=2026-10-30&day=2026-10-05",
  );
});

test("graphOfAddress reads back what graphPath writes", () => {
  const addresses = [
    DEFAULT,
    at("2026-10-10", G_TODAY),
    at("2026-08-11", G_TODAY), // 90 days
    at("2026-10-12", "2026-10-25"),
    at("2026-10-26", G_TODAY, true),
    at("2026-08-11", G_TODAY, true), // a custom 90 days
    at("2026-11-08", G_TODAY, true), // a custom single day
    at("2026-10-01", "2026-10-30", true, "2026-10-05"),
    at("2026-10-26", G_TODAY, false, G_TODAY),
    at("2026-10-26", G_TODAY, false, "2026-10-26"),
  ];
  for (const a of addresses) {
    const path = graphPath(a, G_TODAY);
    assert.deepEqual(graphOfAddress(path.slice(1), G_TODAY), a, path);
  }
});

// ---- Cycle view ----

const inCycle = (cycle = null, day = null, dates = DEFAULT) => ({
  ...dates,
  view: "cycle",
  cycle,
  day,
});

test("graphPath writes Cycle view, after the Dates window it returns to", () => {
  assert.equal(graphPath(inCycle(), G_TODAY), "/?view=cycle");
  assert.equal(
    graphPath(inCycle("2026-10-04"), G_TODAY),
    "/?view=cycle&cycle=2026-10-04",
  );
  assert.equal(
    graphPath(inCycle("2026-10-04", "2026-10-20"), G_TODAY),
    "/?view=cycle&cycle=2026-10-04&day=2026-10-20",
  );
  assert.equal(
    graphPath(inCycle(null, null, at("2026-10-10", G_TODAY)), G_TODAY),
    "/?days=30&view=cycle",
  );
  // Dates view never writes a cycle, whatever the state holds.
  assert.equal(graphPath({ ...DEFAULT, cycle: "2026-10-04" }, G_TODAY), "/");
});

test("graphOfAddress reads Cycle view back", () => {
  for (const a of [
    inCycle(),
    inCycle("2026-10-04"),
    inCycle(null, "2026-11-05"),
    inCycle("2026-07-01", "2026-07-03"),
    inCycle("2026-10-04", null, at("2026-10-12", "2026-10-25")),
    inCycle(null, null, at("2026-10-01", "2026-10-30", true)),
  ]) {
    const path = graphPath(a, G_TODAY);
    assert.deepEqual(graphOfAddress(path.slice(1), G_TODAY), a, path);
  }
});

test("in Cycle view the popup's day needs no window: the page finds its cycle", () => {
  const read = (search) => graphOfAddress(search, G_TODAY).day;
  // Outside the Dates window beside it, which hides it in Dates view.
  assert.equal(read("?view=cycle&day=2026-07-03"), "2026-07-03");
  assert.equal(read("?day=2026-07-03"), null);
  assert.equal(read("?view=cycle&day=2026-11-09"), null); // tomorrow
  assert.equal(read("?view=cycle&day=2026-02-30"), null);
});

test("a cycle the page can't use is the current one", () => {
  for (const search of [
    "?view=cycle&cycle=4", // a number is not a date
    "?view=cycle&cycle=2026-11-09", // tomorrow
    "?view=cycle&cycle=2026-02-30",
    "?view=cycle&cycle=1999-12-31", // before the floor
    "?view=cycle&cycle=",
    "?view=cycle&cycle=2026-10-04&cycle=2026-10-05",
  ]) {
    assert.deepEqual(graphOfAddress(search, G_TODAY), inCycle(), search);
  }
});

test("any other view is Dates, and a cycle without its view is ignored", () => {
  for (const search of [
    "?view=dates",
    "?view=Cycle",
    "?view=",
    "?view=cycle&view=cycle",
    "?cycle=2026-10-04",
    "?view=dates&cycle=2026-10-04",
  ]) {
    assert.deepEqual(graphOfAddress(search, G_TODAY), DEFAULT, search);
  }
});

test("graphOfAddress reads the query string with or without its ?", () => {
  assert.deepEqual(
    graphOfAddress("?days=30", G_TODAY),
    at("2026-10-10", G_TODAY),
  );
  assert.deepEqual(
    graphOfAddress("days=30", G_TODAY),
    at("2026-10-10", G_TODAY),
  );
  assert.deepEqual(graphOfAddress("", G_TODAY), DEFAULT);
});

test("a window the page can't use is the default window", () => {
  const unusable = [
    "?days=31", // not a preset
    "?days=030",
    "?days=",
    "?days=30&to=2026-11-09", // tomorrow
    "?days=30&to=2026-02-30", // no such date
    "?days=30&to=08/11/2026",
    "?days=30&to=2000-01-05", // would start before the floor
    "?days=30&days=30", // given twice
    "?days=30&to=2026-10-25&to=2026-10-25",
    "?to=2026-10-25", // an end without a length
    "?from=2026-10-01", // a start without an end
    "?from=2026-10-30&to=2026-10-01", // reversed
    "?from=2026-08-10&to=2026-11-08", // 91 days
    "?from=2026-11-01&to=2026-11-09", // ends tomorrow
    "?from=1999-12-31&to=2000-01-10", // starts before the floor
    "?from=2026-10-01&to=2026-11-08&days=7", // both kinds at once
  ];
  for (const search of unusable) {
    assert.deepEqual(graphOfAddress(search, G_TODAY), DEFAULT, search);
  }
});

test("the edges that are allowed", () => {
  // Exactly 90 days, custom.
  assert.deepEqual(
    graphOfAddress("?from=2026-08-11&to=2026-11-08", G_TODAY),
    at("2026-08-11", G_TODAY, true),
  );
  // A preset starting on the floor itself.
  assert.deepEqual(
    graphOfAddress("?days=7&to=2000-01-07", G_TODAY),
    at("2000-01-01", "2000-01-07"),
  );
  // Parameters the graph doesn't know are left alone.
  assert.deepEqual(
    graphOfAddress("?utm=x&days=30", G_TODAY),
    at("2026-10-10", G_TODAY),
  );
});

test("the popup's day must be a usable date inside the window", () => {
  const read = (search) => graphOfAddress(search, G_TODAY).day;
  assert.equal(read("?day=2026-11-05"), "2026-11-05");
  assert.equal(read("?day=2026-10-26"), "2026-10-26"); // the window's first
  assert.equal(read("?day=2026-10-25"), null); // just before it
  assert.equal(read("?day=2026-11-09"), null); // tomorrow
  assert.equal(read("?day=2026-02-30"), null);
  assert.equal(read("?day=2026-11-05&day=2026-11-06"), null);
  assert.equal(read("?days=14&to=2026-10-25&day=2026-10-20"), "2026-10-20");
  // A window that falls back takes the day with it only if it fits.
  assert.equal(read("?days=31&day=2026-11-01"), "2026-11-01");
  assert.equal(read("?days=31&day=2026-10-01"), null);
});
