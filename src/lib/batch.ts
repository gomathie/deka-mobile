import type { BatchCheck, CheckResult } from './api';

export type Answer = { passed?: boolean; value?: string };

/**
 * One check's result as the release call sends it. A number outside its
 * range is marked failed here so the screen can say so at once; the server
 * judges the results again on release (the app never decides alone).
 */
export function checkResult(check: BatchCheck, answer: Answer | undefined): CheckResult | undefined {
  if (check.kind === 'pass_fail') return answer?.passed === undefined ? undefined : { check_id: check.id, passed: answer.passed };
  const text = answer?.value?.trim() ?? '';
  const value = Number(text.replace(',', '.'));
  if (text === '' || !Number.isFinite(value)) return undefined;
  const inRange = (check.min == null || value >= check.min) && (check.max == null || value <= check.max);
  return { check_id: check.id, passed: inRange, value };
}

export function checklist(checks: BatchCheck[], answers: Record<number, Answer>) {
  const results = checks.map(check => checkResult(check, answers[check.id])).filter((r): r is CheckResult => r !== undefined);
  const failed = results.some(r => !r.passed);
  return { results, done: results.length, total: checks.length, failed, canRelease: results.length === checks.length && !failed };
}
