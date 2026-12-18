import { RequestError } from '../src/lib/session';
import { nextKey } from '../src/lib/write-key';

const make = () => 'fresh';

// A refusal means the server did nothing; the corrected form needs a new key,
// or the server would refuse it as a reused key with a different body (409).
it('takes a fresh key after the server refused the write', () => {
  for (const status of [403, 404, 409, 422]) expect(nextKey(new RequestError(status, 'No.'), 'first', make)).toBe('fresh');
});

// The outcome is unknown: the same key makes a second try safe (one payment).
it('keeps the key after a lost answer, a 429 or a server error', () => {
  expect(nextKey(new TypeError('Network request failed'), 'first', make)).toBe('first');
  for (const status of [429, 500, 503]) expect(nextKey(new RequestError(status, 'server'), 'first', make)).toBe('first');
});
