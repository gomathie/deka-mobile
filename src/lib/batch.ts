import type { BatchCheck, CheckResult } from './api';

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
