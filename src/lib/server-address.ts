/**
 * The DEKA address the app talks to, from `EXPO_PUBLIC_API_URL`.
 *
 * Why `{metro}`: in a practice run on a phone, the stand-in server runs on the
 * same computer as Metro, and that computer's Wi-Fi address changes (it moved
 * three times on 2026-12-20 and 21, and each time the phone could not sign
 * in until `.env.local` was edited). The phone already knows the computer's
 * address, because it typed it to open Expo Go: Metro hands it back as
 * `hostUri`. So `http://{metro}:8787/admin/api/v1` follows the computer.
 *
 * Only in development: a release build has no Metro, so a `{metro}` address
 * there counts as no address at all and sign-in says so, rather than guessing.
 */
export function serverAddress(raw: string | undefined, metroHost: string | null | undefined, dev: boolean): string {
  const url = (raw ?? '').trim().replace(/\/+$/, '');
  if (!url.includes('{metro}')) return url;
  const host = dev ? metroHost?.trim().replace(/:\d+$/, '') : '';
  return host ? url.replaceAll('{metro}', host) : '';
}
