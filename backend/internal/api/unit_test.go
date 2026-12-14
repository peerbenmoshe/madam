package api

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/jackc/pgx/v5/pgtype"

	"github.com/peerbenmoshe/madam/backend/internal/db"
)

// PATCH /api/me and the day's unit (docs/tech-stack.md §3, AC-28).

func patchMe(t *testing.T, router http.Handler, token, body string) *httptest.ResponseRecorder {
	t.Helper()
	return sendDay(t, router, http.MethodPatch, "/api/me", token, body, nil)
}

// wantUnit checks a 200 with the /api/me body, in unit.
func wantUnit(t *testing.T, rec *httptest.ResponseRecorder, id pgtype.UUID, unit string) {
	t.Helper()
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, body %s; want 200", rec.Code, rec.Body.String())
	}
	var body meResponse
	dec := json.NewDecoder(rec.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(&body); err != nil {
		t.Fatalf("the body is not the /api/me shape: %v", err)
	}
	if body.ID != id.String() || body.TemperatureUnit != unit || body.OnboardedAt == nil {
		t.Errorf("body = %+v, want id %s, %s, onboarded", body, id, unit)
	}
}

// dayUnits reads a day's answer: its unit, and its reading's hundredths
// and unit (0 and "" without one).
func dayUnits(t *testing.T, router http.Handler, token, date string) (unit string, hundredths int, readingUnit string) {
	t.Helper()
	rec := sendDay(t, router, http.MethodGet, "/api/days/"+date, token, "", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET %s: status %d, body %s", date, rec.Code, rec.Body.String())
	}
	var day struct {
		Unit  string `json:"unit"`
		Entry *struct {
			Temperature *struct {
				Hundredths int    `json:"hundredths"`
				Unit       string `json:"unit"`
			} `json:"temperature"`
		} `json:"entry"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &day); err != nil {
		t.Fatalf("GET %s: %v", date, err)
	}
	if day.Entry != nil && day.Entry.Temperature != nil {
		return day.Unit, day.Entry.Temperature.Hundredths, day.Entry.Temperature.Unit
	}
	return day.Unit, 0, ""
}

// TestPatchMeRefuses: every refusal of the body, before the database.
func TestPatchMeRefuses(t *testing.T) {
	tests := []struct {
		name        string
		body        string
		status      int
		code, field string
	}{
		{"not JSON", `fahrenheit`, 400, codeBadRequest, ""},
		{"an unknown field", `{"temperature_unit":"fahrenheit","onboarded_at":null}`, 400, codeBadRequest, ""},
		{"another user's id", `{"temperature_unit":"fahrenheit","id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"}`, 400, codeBadRequest, ""},
		{"the unit as a number", `{"temperature_unit":1}`, 400, codeBadRequest, ""},
		{"no unit", `{}`, 422, codeMissingField, fieldTemperatureUnit},
		{"null", `{"temperature_unit":null}`, 422, codeMissingField, fieldTemperatureUnit},
		{"a symbol", `{"temperature_unit":"°F"}`, 422, codeInvalidValue, fieldTemperatureUnit},
		{"kelvin", `{"temperature_unit":"kelvin"}`, 422, codeInvalidValue, fieldTemperatureUnit},
		{"in capitals", `{"temperature_unit":"Fahrenheit"}`, 422, codeInvalidValue, fieldTemperatureUnit},
	}
	router := newRouter(fakeDB{}, untouchedStore{t}, stubAuthenticator{id: stubUserID}, noHook, liveIdentities, testConfig, fakeFrontend, fixedClock)
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := decodeAPIError(t, patchMe(t, router, "", tc.body), tc.status)
			if got.Code != tc.code || got.Field != tc.field {
				t.Errorf("got code %q field %q, want code %q field %q", got.Code, got.Field, tc.code, tc.field)
			}
		})
	}
}

// TestUnitChange is AC-28 at the API: in °F every answer is in °F, a
// reading typed as 97.91 °F comes back as 97.91 °F (F1), and back in °C
// the same stored value shows in °C.
func TestUnitChange(t *testing.T) {
	s := newOnboardingSetup(t)
	a := newUser(t)
	token := s.token(a)
	onboard(t, s, a, "07:00")

	if unit, _, _ := dayUnits(t, s.router, token, "2026-11-10"); unit != "celsius" {
		t.Errorf("a day without an entry, before the change: unit %q, want celsius", unit)
	}

	wantUnit(t, patchMe(t, s.router, token, `{"temperature_unit":"fahrenheit"}`), a, "fahrenheit")
	if status, me := getMe(t, s.router, "/api/me", token, nil); status != http.StatusOK || me.TemperatureUnit != "fahrenheit" {
		t.Errorf("GET /api/me after the change: %d %+v", status, me)
	}
	if unit, _, _ := dayUnits(t, s.router, token, "2026-11-10"); unit != "fahrenheit" {
		t.Errorf("a day without an entry: unit %q, want fahrenheit", unit)
	}

	// F1: 97.91 °F is stored as 36617 thousandths, and shown back as typed.
	rec := sendDay(t, s.router, http.MethodPut, "/api/days/2026-11-10", token, entryBody(fahrenheit("9791")), nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("PUT 97.91 °F: status %d, body %s", rec.Code, rec.Body.String())
	}
	if unit, h, u := dayUnits(t, s.router, token, "2026-11-10"); unit != "fahrenheit" || h != 9791 || u != "fahrenheit" {
		t.Errorf("in °F: unit %q, reading %d %q; want fahrenheit, 9791 fahrenheit", unit, h, u)
	}
	wantStoredMilli := func(t *testing.T) {
		t.Helper()
		row, found := storedEntry(t, s.store, a, "2026-11-10")
		if !found {
			t.Fatalf("no stored entry")
		}
		if got := row.TemperatureMilliC; !got.Valid || got.Int32 != 36617 {
			t.Errorf("stored %+v, want 36617 thousandths", got)
		}
	}
	wantStoredMilli(t)

	rangeRec := getRange(t, s.router, "?from=2026-11-10&to=2026-11-10", token)
	var rangeBody struct {
		Unit string `json:"unit"`
	}
	if err := json.Unmarshal(rangeRec.Body.Bytes(), &rangeBody); err != nil || rangeBody.Unit != "fahrenheit" {
		t.Errorf("the range in °F: unit %q (%v), body %s", rangeBody.Unit, err, rangeRec.Body.String())
	}

	// Back in °C: the same stored value, shown in °C.
	wantUnit(t, patchMe(t, s.router, token, `{"temperature_unit":"celsius"}`), a, "celsius")
	if unit, h, u := dayUnits(t, s.router, token, "2026-11-10"); unit != "celsius" || h != 3662 || u != "celsius" {
		t.Errorf("back in °C: unit %q, reading %d %q; want celsius, 3662 celsius", unit, h, u)
	}
	wantStoredMilli(t)

	// The same unit again changes nothing and is not an error.
	wantUnit(t, patchMe(t, s.router, token, `{"temperature_unit":"celsius"}`), a, "celsius")
}

// Before onboarding there is nothing shown in a unit, and PATCH creates no
// row.
func TestPatchMeNeedsOnboarding(t *testing.T) {
	s := newOnboardingSetup(t)
	a := newUser(t)
	token := s.token(a)

	got := decodeAPIError(t, patchMe(t, s.router, token, `{"temperature_unit":"fahrenheit"}`), http.StatusConflict)
	if got.Code != codeNotOnboarded {
		t.Errorf("no row: code %q, want %q", got.Code, codeNotOnboarded)
	}
	if userExists(t, s.store, a) {
		t.Errorf("PATCH created a users row")
	}

	if status, _ := getMe(t, s.router, "/api/me", token, nil); status != http.StatusOK {
		t.Fatalf("GET /api/me: %d", status)
	}
	got = decodeAPIError(t, patchMe(t, s.router, token, `{"temperature_unit":"fahrenheit"}`), http.StatusConflict)
	if got.Code != codeNotOnboarded {
		t.Errorf("not onboarded: code %q, want %q", got.Code, codeNotOnboarded)
	}
	if _, me := getMe(t, s.router, "/api/me", token, nil); me.TemperatureUnit != "celsius" {
		t.Errorf("the unit changed before onboarding: %q", me.TemperatureUnit)
	}
}

// TestUnitIsolation is AC-16 for PATCH /api/me: A's unit is A's alone,
// however A names B.
func TestUnitIsolation(t *testing.T) {
	s := newOnboardingSetup(t)
	a, b := newUser(t), newUser(t)
	tokenA, tokenB := s.token(a), s.token(b)
	onboard(t, s, a, "07:00")
	onboard(t, s, b, "07:00")

	rec := sendDay(t, s.router, http.MethodPatch, "/api/me?id="+b.String()+"&user_id="+b.String(), tokenA,
		`{"temperature_unit":"fahrenheit"}`, map[string]string{"X-User-Id": b.String()})
	wantUnit(t, rec, a, "fahrenheit")
	if _, me := getMe(t, s.router, "/api/me", tokenB, nil); me.TemperatureUnit != "celsius" {
		t.Errorf("B's unit after A's change: %q, want celsius", me.TemperatureUnit)
	}
	if unit, _, _ := dayUnits(t, s.router, tokenB, "2026-11-10"); unit != "celsius" {
		t.Errorf("B's day after A's change: unit %q, want celsius", unit)
	}
	rec = sendDay(t, s.router, http.MethodPatch, "/api/me/"+b.String(), tokenA, `{"temperature_unit":"celsius"}`, nil)
	decodeAPIError(t, rec, http.StatusNotFound)

	// As madam_app, A naming B in the query changes neither: not B's row,
	// which the policy hides, and not A's own.
	err := s.store.InUserTx(t.Context(), a, func(q *db.Queries) error {
		return q.SetTemperatureUnit(t.Context(), db.SetTemperatureUnitParams{TemperatureUnit: db.TemperatureUnitCelsius, ID: b})
	})
	if err != nil {
		t.Fatalf("SetTemperatureUnit naming B, as A: %v", err)
	}
	if _, me := getMe(t, s.router, "/api/me", tokenA, nil); me.TemperatureUnit != "fahrenheit" {
		t.Errorf("A's unit after A named B: %q, want fahrenheit", me.TemperatureUnit)
	}
	if _, me := getMe(t, s.router, "/api/me", tokenB, nil); me.TemperatureUnit != "celsius" {
		t.Errorf("B's unit after A named B: %q, want celsius", me.TemperatureUnit)
	}
}
