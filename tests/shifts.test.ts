import { isKnownShift, likelyDay, likelyShift } from '../src/lib/shifts';

// Why: a shift entry names a day and a shift; a wrong day would put output on
// the wrong shift in DEKA. These are only the starting choice on the form.
const at = (hour: number) => new Date(2026, 11, 18, hour, 30);
const NAMES = ['morning', 'afternoon', 'night'];

it('offers the shift running now, or the night shift before 6:00', () => {
  expect(likelyShift(NAMES, at(7))).toBe('morning');
  expect(likelyShift(NAMES, at(15))).toBe('afternoon');
  expect(likelyShift(NAMES, at(23))).toBe('night');
  expect(likelyShift(NAMES, at(3))).toBe('night');
});

it("uses the factory's own names when they differ", () => {
  expect(likelyShift(['Team A', 'Team B'], at(7))).toBe('Team A');
  expect(likelyShift([], at(7))).toBeUndefined();
  expect(isKnownShift('Team A')).toBe(false);
  expect(isKnownShift('night')).toBe(true);
});

it('puts a night shift recorded in the morning on the day before', () => {
  expect(likelyDay('night', at(7))).toBe('2026-12-17');
  expect(likelyDay('night', at(23))).toBe('2026-12-18');
  expect(likelyDay('morning', at(7))).toBe('2026-12-18');
});
