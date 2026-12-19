import { RequestError } from './session';

export type CacheStore = {
  read<T>(key: string): Promise<{ data: T; saved_at: string } | null>;
  write(key: string, data: unknown, savedAt: string): Promise<void>;
  remove(key: string): Promise<void>;
  clear(): Promise<void>;
};

export type Cached<T> = { data: T; savedAt: string; fromCache: boolean };

/** No connection, a timeout or a server outage: the last copy may be shown. */
export function isUnreachable(error: unknown) {
  if (error instanceof RequestError) return error.status >= 500 || error.status === 429;
  return true;
}

// Brief: "Lists show the last copy with its time." A refusal (403, 404) is the
// server's answer and is never covered up with an old copy. After a 404 the
// copy is deleted too: a withdrawn procedure must not come back when the phone
// goes offline (lead, 2026-12-19 10:58).
export async function readThrough<T>(
  cache: CacheStore,
  key: string,
  fetcher: () => Promise<T>,
  options: { now?: () => Date; keep?: (data: T) => unknown } = {},
): Promise<Cached<T>> {
  try {
    const data = await fetcher();
    const savedAt = (options.now ?? (() => new Date()))().toISOString();
    await cache.write(key, options.keep ? options.keep(data) : data, savedAt);
    return { data, savedAt, fromCache: false };
  } catch (error) {
    if (isUnreachable(error)) {
      const row = await cache.read<T>(key);
      if (row) return { data: row.data, savedAt: row.saved_at, fromCache: true };
    }
    if (error instanceof RequestError && error.status === 404) await cache.remove(key);
    throw error;
  }
}

export function memoryCache(): CacheStore {
  const rows = new Map<string, { data: string; saved_at: string }>();
  return {
    async read<T>(key: string) {
      const row = rows.get(key);
      return row ? { data: JSON.parse(row.data) as T, saved_at: row.saved_at } : null;
    },
    async write(key, data, savedAt) { rows.set(key, { data: JSON.stringify(data), saved_at: savedAt }); },
    async remove(key) { rows.delete(key); },
    async clear() { rows.clear(); },
  };
}
