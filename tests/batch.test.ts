import type { BatchCheck } from '../src/lib/api';
import { checklist, checkResult } from '../src/lib/batch';

// Why: a failed check must never be released (lead's review: Release and
// Hold, a failed check holds). The server judges again; the screen must not
// even offer Release for an incomplete or failed checklist.
const seal: BatchCheck = { id: 1, label: 'Seal check', kind: 'pass_fail' };
const chlorine: BatchCheck = { id: 3, label: 'Chlorine residual', kind: 'number', min: 0.2, max: 0.5 };

it('reads a number against its range, with a comma or a dot', () => {
  expect(checkResult(chlorine, { value: '0,3' })).toEqual({ check_id: 3, passed: true, value: 0.3 });
  expect(checkResult(chlorine, { value: '0.6' })).toEqual({ check_id: 3, passed: false, value: 0.6 });
  expect(checkResult(chlorine, { value: '' })).toBeUndefined();
  expect(checkResult(seal, {})).toBeUndefined();
});

it('allows release only when every check is answered and none failed', () => {
  expect(checklist([seal, chlorine], { 1: { passed: true } }).canRelease).toBe(false);
  expect(checklist([seal, chlorine], { 1: { passed: true }, 3: { value: '0.3' } }).canRelease).toBe(true);
  const failed = checklist([seal, chlorine], { 1: { passed: false }, 3: { value: '0.3' } });
  expect(failed.canRelease).toBe(false);
  expect(failed.failed).toBe(true);
  expect(failed.done).toBe(2);
});
