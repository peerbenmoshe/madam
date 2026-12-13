package fam

import "testing"

// adjustChecksum is one number that stands for what Adjust returns across
// seventeen million inputs (below). The page holds a copy of Adjust's
// arithmetic, for the day screen's live line (docs/tech-stack.md §1.3), and
// its test computes the same checksum with that copy and expects this same
// number: frontend/src/lib/adjust.test.mjs.
//
// So if this test fails, the arithmetic changed. If that was meant, the
// copy in frontend/src/lib/adjust.ts must change with it, and then both
// numbers together. Never update one alone.
const adjustChecksum = 863312314

// TestAdjustMatchesThePagesCopy folds every adjusted value, in hundredths
// of °C, into one number: for each of four fixed times, every accepted
// temperature from 20.00 to 50.00 °C, at every minute of the day. That is
// 4 × 3,001 × 1,440 = 17,285,760 readings.
func TestAdjustMatchesThePagesCopy(t *testing.T) {
	const modulus = 1_000_000_007
	hash, readings := 0, 0
	for _, fixed := range []Minutes{0, 390, 420, 1439} {
		for hundredths := 2000; hundredths <= 5000; hundredths++ {
			raw, err := FromCelsius(HundredthsC(hundredths))
			if err != nil {
				t.Fatalf("FromCelsius(%d): %v", hundredths, err)
			}
			for measured := Minutes(0); measured < minutesPerDay; measured++ {
				a, err := Adjust(raw, measured, fixed)
				if err != nil {
					t.Fatalf("Adjust(%d, %d, %d): %v", raw, measured, fixed, err)
				}
				_, adjusted := a.Celsius()
				hash = (hash*31 + int(adjusted)) % modulus
				readings++
			}
		}
	}
	if readings != 17_285_760 {
		t.Errorf("%d readings, want 17,285,760", readings)
	}
	if hash != adjustChecksum {
		t.Errorf("checksum = %d, want %d: Adjust's arithmetic changed. See adjustChecksum.", hash, adjustChecksum)
	}
}

// adjustFahrenheitChecksum is adjustChecksum's twin for a reading typed in
// °F (Slice 9): the page's copy converts what she types to thousandths,
// adjusts, and shows the value in °F, and whether it counts as adjusted is
// decided in Celsius (fam-rules §3.4, §3.5). Its test,
// frontend/src/lib/adjust.test.mjs, expects this same number. Never update
// one alone.
const adjustFahrenheitChecksum = 381485103

// TestAdjustInFahrenheitMatchesThePagesCopy folds, for each of four fixed
// times, every accepted °F input from 68.00 to 122.00 at every minute of
// the day, what the server would show: the adjusted value in hundredths
// of °F, and whether it counts as adjusted. That is 4 × 5,401 × 1,440 =
// 31,109,760 readings, and every raw value between two hundredths of °C
// that a °F input can store.
func TestAdjustInFahrenheitMatchesThePagesCopy(t *testing.T) {
	const modulus = 1_000_000_007
	hash, readings := 0, 0
	for _, fixed := range []Minutes{0, 390, 420, 1439} {
		for f := 6800; f <= 12200; f++ {
			raw, err := FromFahrenheit(HundredthsF(f))
			if err != nil {
				t.Fatalf("FromFahrenheit(%d): %v", f, err)
			}
			for measured := Minutes(0); measured < minutesPerDay; measured++ {
				a, err := Adjust(raw, measured, fixed)
				if err != nil {
					t.Fatalf("Adjust(%d, %d, %d): %v", raw, measured, fixed, err)
				}
				_, adjusted := a.Fahrenheit()
				flag := 0
				if a.IsAdjusted() {
					flag = 1
				}
				hash = (hash*31 + 2*int(adjusted) + flag) % modulus
				readings++
			}
		}
	}
	if readings != 31_109_760 {
		t.Errorf("%d readings, want 31,109,760", readings)
	}
	if hash != adjustFahrenheitChecksum {
		t.Errorf("checksum = %d, want %d: the °F arithmetic changed. See adjustFahrenheitChecksum.", hash, adjustFahrenheitChecksum)
	}
}
