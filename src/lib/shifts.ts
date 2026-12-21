import { localDate } from './format';

/** The names the server uses today; a factory may have others, which are shown as they are. */
const KNOWN = ['morning', 'afternoon', 'night'];
export const isKnownShift = (name: string) => KNOWN.includes(name);

/**
 * The shift to offer first: the one running now. Only a starting point, so
 * the app shows no hours: the server does not send them, and each factory
 * sets its own.
 */
export function likelyShift(names: string[], now = new Date()) {
  const hour = now.getHours();
  const name = hour >= 6 && hour < 14 ? 'morning' : hour >= 14 && hour < 22 ? 'afternoon' : 'night';
  return names.includes(name) ? name : names[0];
}

/**
 * The day to offer for a shift. A night shift recorded before noon is last
 * night's, so it starts at yesterday; the person can change it.
 */
export function likelyDay(name: string | undefined, now = new Date()) {
  const lastNight = name === 'night' && now.getHours() < 12;
  return localDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (lastNight ? 1 : 0), 12));
}
