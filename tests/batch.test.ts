import type { BatchCheck } from '../src/lib/api';
import { checklist } from '../src/lib/batch';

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
