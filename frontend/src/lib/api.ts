import { ApiError, apiErrorFrom } from "./apiError.ts";
import { accessToken } from "./auth.ts";
import type { CycleList } from "./cyclePages.ts";
import type { Day, DayBody } from "./dayText.ts";
import type { GraphWindow, Range } from "./graph.ts";
import type { OnboardingBody } from "./onboardingText.ts";
import type { Periods, TimeChange } from "./settingsText.ts";
import type { Unit } from "./temperature.ts";

// Calls to our own API. Every one carries the signed-in user's token; the
// server takes the user's identity from it and from nothing else.

export { ApiError };

// call sends one request and returns the decoded answer, or throws an
// ApiError: status 0 when there was no answer at all, 401 when nobody is
// signed in here, otherwise the server's status with its code and field.
// A 204 has no body, and returns undefined.
async function call<T>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
) {
  const token = await accessToken();
  if (token === null) {
    throw new ApiError(401);
  }
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      cache: "no-store",
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ApiError(0);
  }
  if (!res.ok) {
    // The body may be anything: read it as text and let apiErrorFrom decide.
    throw apiErrorFrom(res.status, await res.text().catch(() => ""));
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

// The signed-in user's own account (GET /api/me). The first call creates
// her row in our database.
export type Me = {
  id: string;
  temperature_unit: "celsius" | "fahrenheit";
  // null until onboarding is finished.
  onboarded_at: string | null;
};

export function fetchMe(): Promise<Me> {
  return call<Me>("GET", "/api/me");
}

// Stores her onboarding answers (POST /api/onboarding) and returns her
// account as it now is. A second submit is refused with 409
// already_onboarded and changes nothing.
export function submitOnboarding(body: OnboardingBody): Promise<Me> {
  return call<Me>("POST", "/api/onboarding", body);
}

// What one day holds (GET /api/days/{date}): its entry, or null, and her
// usual measurement time on that date. date is "YYYY-MM-DD".
export function fetchDay(date: string): Promise<Day> {
  return call<Day>("GET", `/api/days/${date}`);
}

// Saves the day's entry, new or existing (PUT /api/days/{date}), and
// returns the day as it now is. When she must be asked something first the
// server answers 409 with the question as the error's code; the same body
// is then sent again with that name in `confirmed`.
export function saveDay(date: string, body: DayBody): Promise<Day> {
  return call<Day>("PUT", `/api/days/${date}`, body);
}

// Deletes her account (DELETE /api/me): every row of hers, then her login
// (docs/tech-stack.md §4). 204 once both are gone; sent again after a 502,
// it deletes what is left.
export function deleteAccount(): Promise<void> {
  return call<void>("DELETE", "/api/me");
}

// Deletes the day's entry (DELETE /api/days/{date}/entry). The server
// answers 204 whether or not there was one: either way, there is none now.
export function deleteEntry(date: string): Promise<void> {
  return call<void>("DELETE", `/api/days/${date}/entry`);
}

// Every day from window.from to window.to, both included, at most 90 (GET
// /api/days?from&to): what the graph and its popup show, worked out by the
// server. The page asks only for windows graph.ts has checked.
export function fetchDays(window: GraphWindow): Promise<Range> {
  return call<Range>("GET", `/api/days?from=${window.from}&to=${window.to}`);
}

// Where every cycle begins and ends, and the days before the first one (GET
// /api/cycles): what Cycle view turns into pages (cyclePages.ts).
export function fetchCycles(): Promise<CycleList> {
  return call<CycleList>("GET", "/api/cycles");
}

// Settings (docs/tech-stack.md §3, Slice 9).

export function setUnit(unit: Unit): Promise<Me> {
  return call<Me>("PATCH", "/api/me", { temperature_unit: unit });
}

export function fetchMeasurementTimes(): Promise<Periods> {
  return call<Periods>("GET", "/api/measurement-times");
}

export function changeMeasurementTime(change: TimeChange): Promise<Periods> {
  return call<Periods>("POST", "/api/measurement-times", change);
}

// Undoes the latest change, named by its first day.
export function undoMeasurementTime(from: string): Promise<Periods> {
  return call<Periods>("DELETE", `/api/measurement-times/${from}`);
}
