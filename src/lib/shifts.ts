import { isoWithZone } from './format';

export type ShiftName = 'morning' | 'afternoon' | 'night';
export const SHIFTS: ShiftName[] = ['morning', 'afternoon', 'night'];

// The factory's three shifts (mockup 19: "6:00 am to 2:00 pm"). Times are
// sent with the phone's zone, as the server asks (lead, 2026-12-18).
const HOURS: Record<ShiftName, [number, number]> = { morning: [6, 14], afternoon: [14, 22], night: [22, 6] };

/** The shift running now, or just finished: the one a person records. */
export function currentShift(now = new Date()): ShiftName {
  const hour = now.getHours();
  if (hour >= 6 && hour < 14) return 'morning';
  if (hour >= 14 && hour < 22) return 'afternoon';
  return 'night';
}

/**
 * Start and end of a shift on the day it is recorded. A night shift recorded
 * before noon is last night's (22:00 yesterday to 6:00 today); later in the
 * day it is tonight's.
 */
export function shiftWindow(name: ShiftName, now = new Date()) {
  const [from, to] = HOURS[name];
  const day = (offset: number, hour: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour, 0, 0);
  if (name !== 'night') return { started_at: isoWithZone(day(0, from)), ended_at: isoWithZone(day(0, to)) };
  const lastNight = now.getHours() < 12;
  return lastNight
    ? { started_at: isoWithZone(day(-1, from)), ended_at: isoWithZone(day(0, to)) }
    : { started_at: isoWithZone(day(0, from)), ended_at: isoWithZone(day(1, to)) };
}
