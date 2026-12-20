import type { BatchCheck, BatchRow, CheckResult } from './api';

/** What the person chose for each check: true is Pass, false is Fail. */
export type Answers = Record<string, boolean | undefined>;

/**
 * The checklist as the release call sends it. Every check is Pass or Fail
 * (lead, 2026-12-19); the server judges them again on release, so this only
 * tells the screen which button to offer.
 */
export function checklist(checks: BatchCheck[], answers: Answers) {
  const results = checks.flatMap((check): CheckResult[] => {
    const passed = answers[check.id];
    return passed === undefined ? [] : [{ check_id: check.id, passed }];
  });
  const failed = results.some(r => !r.passed);
  return { results, done: results.length, total: checks.length, failed, canRelease: results.length === checks.length && !failed };
}

/**
 * The line that says why a batch is held or rejected, or undefined when
 * nobody gave a reason. Without it a batch someone put on hold looks the same
 * as one nobody has checked: both are "held" (lead, 2026-12-19 14:07).
 */
export function batchReason({ quality_state, reason }: Pick<BatchRow, 'quality_state' | 'reason'>) {
  const words = reason?.trim();
  if (!words || quality_state === 'released') return undefined;
  return { key: quality_state === 'rejected' ? 'batches.rejectedWhy' : 'batches.heldWhy', reason: words };
}
