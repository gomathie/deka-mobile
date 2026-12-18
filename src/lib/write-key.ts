import { isRefusal } from './queue';

/**
 * The Idempotency-Key for the next try of an online-only write (payment,
 * expense, transfer validation, batch release or hold, approval).
 *
 * Why: the server answers a reused key with the stored result, and refuses a
 * reused key with a different body (409, docs/api-gaps.md). After a refusal
 * (403, 404, 409, 422...) the server did nothing, and the person usually
 * corrects the form, so the next try needs a fresh key or it would be
 * refused as a reused one. After a lost answer, 429 or a 5xx the outcome is
 * unknown, so the same key is kept: a second tap cannot pay twice.
 */
export function nextKey(error: unknown, current: string, make: () => string) {
  return isRefusal(error) ? make() : current;
}
