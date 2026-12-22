import { isUnreachable } from './cached';
import type { GateWritten } from './api';
import type { Queue, QueueKind } from './queue';

/**
 * A registration as the server stores it (lead, 2026-12-21: capitals, single
 * spaces), so the phone shows and sends one spelling of a lorry.
 */
export function tidyRegistration(text: string) {
  return text.toUpperCase().replace(/\s+/g, ' ').trimStart();
}

/** Suggestions start after about 3 letters (owner, 2026-12-21); spaces do not count. */
export const SEARCH_FROM = 3;
export function searchable(text: string) {
  return text.replace(/\s+/g, '').length >= SEARCH_FROM;
}

/** Gate and driver writes: field work sent at once online, kept in the outbox otherwise. */
type GateKind = Exclude<QueueKind, 'stock_count' | 'shift_production'>;
// Draft sales use the same path: a quotation, never a confirmed order (plan MA-A4).

/**
 * Online, a gate write is sent at once, so the loader reads the server's
 * warnings (stock below zero, D-GF-14) before leaving the gate. Without a
 * connection, or when the server cannot answer, it waits in the outbox with
 * the same Idempotency-Key and the time it happened (protected decision
 * "Offline writes", widened 2026-12-21); sending it twice stores it once.
 * A refusal (422) is shown on the form, where it can be put right.
 */
export async function saveGateWrite(
  deps: { online: boolean; queue: Pick<Queue, 'add'>; write: (path: string, body: unknown, key: string) => Promise<GateWritten> },
  input: { kind: GateKind; path: string; body: unknown; label: string; key: string },
): Promise<{ queued: boolean; warnings: string[] }> {
  if (deps.online) {
    try {
      const answer = await deps.write(input.path, input.body, input.key);
      return { queued: false, warnings: answer.warnings ?? [] };
    } catch (error) {
      if (!isUnreachable(error)) throw error;
    }
  }
  await deps.queue.add(input.kind, { method: 'POST', path: input.path, body: input.body, label: input.label, key: input.key });
  return { queued: true, warnings: [] };
}
