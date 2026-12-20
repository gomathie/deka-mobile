import type { BatchCheck } from '../src/lib/api';
import { batchReason, checklist } from '../src/lib/batch';

// Why: a failed check must never be released (lead's review: Release and
// Hold, a failed check holds). The server judges again; the screen must not
// even offer Release for an incomplete or failed checklist.
const checks: BatchCheck[] = [
  { id: 'seal', label: 'Seal check', kind: 'pass_fail' },
  { id: 'chlorine', label: 'Chlorine residual within range', kind: 'pass_fail' },
];

it('allows release only when every check is answered and none failed', () => {
  expect(checklist(checks, {}).canRelease).toBe(false);
  expect(checklist(checks, { seal: true }).canRelease).toBe(false);
  expect(checklist(checks, { seal: true, chlorine: true }).canRelease).toBe(true);
  const failed = checklist(checks, { seal: false, chlorine: true });
  expect(failed.canRelease).toBe(false);
  expect(failed.failed).toBe(true);
  expect(failed.done).toBe(2);
});

it('sends the check ids exactly as the server gave them', () => {
  expect(checklist(checks, { seal: true, chlorine: false }).results).toEqual([
    { check_id: 'seal', passed: true }, { check_id: 'chlorine', passed: false },
  ]);
});

// Why: "held" means both "nobody checked it" and "someone stopped it". Only
// the reason tells them apart, and production does not send it yet (lead, 2026-12-19 14:07).
it('says why a batch is held only when a person said so', () => {
  expect(batchReason({ quality_state: 'held', reason: ' Seal leaks ' })).toEqual({ key: 'batches.heldWhy', reason: 'Seal leaks' });
  expect(batchReason({ quality_state: 'held', reason: null })).toBeUndefined();
  expect(batchReason({ quality_state: 'held' })).toBeUndefined();
  expect(batchReason({ quality_state: 'rejected', reason: 'Bad smell' })?.key).toBe('batches.rejectedWhy');
});
