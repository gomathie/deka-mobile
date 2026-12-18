import { currentShift, shiftWindow } from '../src/lib/shifts';

// Why: a shift entry carries its start and end; a wrong day would put output
// on the wrong shift in DEKA. Times are local, with the phone's zone.
const at = (hour: number) => new Date(2026, 11, 18, hour, 30);

it('picks the shift running now, or the night shift before 6:00', () => {
  expect(currentShift(at(7))).toBe('morning');
  expect(currentShift(at(15))).toBe('afternoon');
  expect(currentShift(at(23))).toBe('night');
  expect(currentShift(at(3))).toBe('night');
});

it('places day shifts on today', () => {
  const morning = shiftWindow('morning', at(9));
  expect(morning.started_at.slice(0, 16)).toBe('2026-12-18T06:00');
  expect(morning.ended_at.slice(0, 16)).toBe('2026-12-18T14:00');
});

it('records last night before noon and tonight after', () => {
  const early = shiftWindow('night', at(7));
  expect(early.started_at.slice(0, 16)).toBe('2026-12-17T22:00');
  expect(early.ended_at.slice(0, 16)).toBe('2026-12-18T06:00');
  const late = shiftWindow('night', at(23));
  expect(late.started_at.slice(0, 16)).toBe('2026-12-18T22:00');
  expect(late.ended_at.slice(0, 16)).toBe('2026-12-19T06:00');
  expect(late.started_at).toMatch(/[+-]\d\d:\d\d$/);
});
