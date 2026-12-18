import { isRefusal } from './queue';
import { RequestError } from './session';

/**
 * The Idempotency-Key for the next try of an online-only write (payment,
 * expense, transfer validation, batch release or hold, approval).
 *
 * Why (contract confirmed by the lead, agent-chat 16:20): the server stores a
 * key only with a successful write. After a refusal (403, 404, 422...) it
 * stored nothing and the person usually corrects the form, so the contract
 * is a fresh key for the next try: each attempt has its own key.
 * After a lost answer, 429 or a 5xx the outcome is unknown, so the same key
 * is kept: a second tap returns the stored result and cannot pay twice.
 *
 * 409 is the exception: that key already produced a record with other
 * details. It is shown as such and never retried, so the key is kept: a new
 * one would let a second tap make a second record.
 */
export function nextKey(error: unknown, current: string, make: () => string) {
  return isRefusal(error) && !isAlreadySent(error) ? make() : current;
}

/** The key already produced a record from a different body (lead, 16:20). */
export function isAlreadySent(error: unknown) {
  return error instanceof RequestError && error.status === 409 && error.message !== 'busy';
}
