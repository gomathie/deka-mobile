import { RequestError, type Method, type RequestInit } from './session';

// Protected decision (AGENTS.md, "Offline writes"): only these kinds may wait
// on the phone. Payments, confirmed invoices, expenses, transfer validation and
// batch hold or release are never queued: those screens refuse offline instead.
// Widened 2026-12-21 (owner: "yes allow loads and security money offline"):
// a gate load and security's record of money held. Neither is a payment; the
// office accepts security's money online at handover.
// Unparked 2026-12-22 (owner: build the driver screens): the driver writes the
// protected decision already lists: trip start and finish with the odometer,
// proof of delivery, a problem report and a fuel entry. None is money.
export const QUEUEABLE = ['stock_count', 'shift_production', 'gate_load', 'gate_collection', 'trip_start', 'trip_complete', 'delivery_proof', 'stop_problem', 'fuel_entry', 'draft_sale'] as const;
export type QueueKind = (typeof QUEUEABLE)[number];

export type QueueState = 'waiting' | 'refused';

export type QueueItem = {
  /** The Idempotency-Key sent with every attempt; never changes for this entry. */
  key: string;
  kind: QueueKind;
  company: number;
  method: Method;
  path: string;
  body: unknown;
  /** What the person sees in the outbox, e.g. "Packing tape · Main warehouse". */
  label: string;
  created_at: string;
  state: QueueState;
  attempts: number;
  error?: string;
  status?: number;
};

export interface QueueStore {
  /** All entries in the order they were added. */
  all(): Promise<QueueItem[]>;
  add(item: QueueItem): Promise<void>;
  update(key: string, patch: Partial<QueueItem>): Promise<void>;
  remove(key: string): Promise<void>;
  clear(): Promise<void>;
}

type Send = (path: string, init: RequestInit) => Promise<unknown>;

// Server errors (5xx) and 429 are retried on later flushes, but only this many
// times: a write is never retried forever (brief). Network failures do not
// count, because the phone is simply offline.
export const MAX_SERVER_ATTEMPTS = 5;

/** A refusal is the server's answer; it is kept and shown, never retried by itself. */
export function isRefusal(error: unknown) {
  return error instanceof RequestError && [400, 403, 404, 409, 410, 413, 415, 422].includes(error.status);
}

function isServerTrouble(error: unknown) {
  return error instanceof RequestError && (error.status === 429 || error.status >= 500);
}

export function createQueue(store: QueueStore, options: {
  send: Send;
  company: () => number | undefined;
  uuid: () => string;
  now?: () => Date;
  changed?: () => void;
}) {
  const now = options.now ?? (() => new Date());
  const changed = () => options.changed?.();
  let flushing: Promise<FlushResult> | undefined;

  type FlushResult = { sent: number; refused: number; stopped: boolean };

  async function flushOnce(): Promise<FlushResult> {
    const result: FlushResult = { sent: 0, refused: 0, stopped: false };
    const company = options.company();
    if (!company) return result;
    for (const item of await store.all()) {
      // Another company's entries wait until that company is open again.
      if (item.company !== company || item.state !== 'waiting') continue;
      try {
        await options.send(item.path, { method: item.method, body: item.body, key: item.key });
        await store.remove(item.key);
        result.sent++;
      } catch (error) {
        if (error instanceof RequestError && error.status === 401) {
          // The session wipe has already cleared the queue; stop here.
          result.stopped = true;
          break;
        }
        if (isRefusal(error)) {
          const refusal = error as RequestError;
          await store.update(item.key, {
            state: 'refused', status: refusal.status, error: refusal.message, attempts: item.attempts + 1,
          });
          result.refused++;
          continue;
        }
        if (isServerTrouble(error)) {
          const attempts = item.attempts + 1;
          const status = (error as RequestError).status;
          await store.update(item.key, attempts >= MAX_SERVER_ATTEMPTS
            ? { state: 'refused', status, error: 'server', attempts }
            : { attempts, status, error: 'server' });
        }
        // Keep the order: a later entry must not overtake one that could not be sent.
        result.stopped = true;
        break;
      } finally {
        changed();
      }
    }
    return result;
  }

  let again: Promise<FlushResult> | undefined;

  // Only one flush runs at a time. A flush asked for while one runs may be
  // for an entry added after that flush read the outbox (a count saved
  // online), so one more pass follows it; any number of such asks share it.
  function flush(): Promise<FlushResult> {
    if (!flushing) {
      flushing = flushOnce().finally(() => { flushing = undefined; });
      return flushing;
    }
    again ??= flushing.then(() => undefined, () => undefined).then(() => {
      again = undefined;
      return flush();
    });
    return again;
  }

  return {
    /**
     * `key` lets a write carry its own idempotency key in the body too (the
     * shift's `submission_key`); it must be the same value as the header.
     */
    async add(kind: QueueKind, input: { method: Method; path: string; body: unknown; label: string; key?: string }) {
      if (!QUEUEABLE.includes(kind)) throw new Error('not queueable');
      const company = options.company();
      if (!company) throw new RequestError(403, 'company');
      const { key = options.uuid(), ...rest } = input;
      const item: QueueItem = {
        key, kind, company, ...rest,
        created_at: now().toISOString(), state: 'waiting', attempts: 0,
      };
      await store.add(item);
      changed();
      return item;
    },
    /** Sends waiting entries in order. Only one flush runs at a time. */
    flush,
    items: () => store.all(),
    /** The person chose to send a refused entry again, with the same key. */
    async retry(key: string) {
      await store.update(key, { state: 'waiting', attempts: 0, error: undefined, status: undefined });
      changed();
    },
    /** The person chose to drop an entry; nothing is sent. */
    async discard(key: string) {
      await store.remove(key);
      changed();
    },
    async clear() {
      await store.clear();
      changed();
    },
  };
}

export type Queue = ReturnType<typeof createQueue>;

export function memoryQueueStore(): QueueStore {
  let items: QueueItem[] = [];
  return {
    all: async () => items.map(item => ({ ...item })),
    add: async item => { items.push({ ...item }); },
    update: async (key, patch) => { items = items.map(item => item.key === key ? { ...item, ...patch } : item); },
    remove: async key => { items = items.filter(item => item.key !== key); },
    clear: async () => { items = []; },
  };
}
