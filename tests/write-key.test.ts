import { i18n, setupI18n } from '../src/i18n';

import { errorText } from '../src/lib/errors';
import { RequestError } from '../src/lib/session';
import { isAlreadySent, nextKey } from '../src/lib/write-key';

const make = () => 'fresh';

// Contract (lead, 16:20): a refusal stores nothing, and the next attempt
// takes a new key.
it('takes a fresh key after the server refused the write', () => {
  for (const status of [403, 404, 422]) expect(nextKey(new RequestError(status, 'No.'), 'first', make)).toBe('fresh');
});

// The outcome is unknown: the same key makes a second try safe (one payment).
it('keeps the key after a lost answer, a 429 or a server error', () => {
  expect(nextKey(new TypeError('Network request failed'), 'first', make)).toBe('first');
  for (const status of [429, 500, 503]) expect(nextKey(new RequestError(status, 'server'), 'first', make)).toBe('first');
});

// 409: that key already made a record with other details. Never retried; a
// new key would let a second tap make a second record.
it('keeps the key after a 409 and says it was already sent', () => {
  setupI18n('en');
  const conflict = new RequestError(409, 'Key reused with a different body.');
  expect(nextKey(conflict, 'first', make)).toBe('first');
  expect(isAlreadySent(conflict)).toBe(true);
  expect(errorText(i18n.t.bind(i18n), conflict)).toBe('This was already sent with other details.');
  // The app's own sign-in guard is not the server's conflict.
  expect(isAlreadySent(new RequestError(409, 'busy'))).toBe(false);
});
