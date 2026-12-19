import * as SQLite from 'expo-sqlite';

import type { CacheStore } from './cached';
import type { QueueItem, QueueStore } from './queue';

// One database for the outbox, the read cache and phone preferences. It never holds the token
// (protected decision "Session token": SecureStore only), and both tables are
// emptied on sign-out and on a 401.
let opening: Promise<SQLite.SQLiteDatabase> | undefined;

function db() {
  opening ??= SQLite.openDatabaseAsync('deka.db').then(async database => {
    await database.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS outbox (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT NOT NULL UNIQUE,
        item TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS prefs (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS cache (
        key TEXT PRIMARY KEY NOT NULL,
        data TEXT NOT NULL,
        saved_at TEXT NOT NULL
      );
    `);
    return database;
  });
  return opening;
}

export const sqliteQueueStore: QueueStore = {
  async all() {
    const rows = await (await db()).getAllAsync<{ item: string }>('SELECT item FROM outbox ORDER BY seq');
    return rows.map(row => JSON.parse(row.item) as QueueItem);
  },
  async add(item) {
    await (await db()).runAsync('INSERT INTO outbox (key, item) VALUES (?, ?)', item.key, JSON.stringify(item));
  },
  async update(key, patch) {
    const database = await db();
    const row = await database.getFirstAsync<{ item: string }>('SELECT item FROM outbox WHERE key = ?', key);
    if (!row) return;
    await database.runAsync('UPDATE outbox SET item = ? WHERE key = ?', JSON.stringify({ ...JSON.parse(row.item), ...patch }), key);
  },
  async remove(key) {
    await (await db()).runAsync('DELETE FROM outbox WHERE key = ?', key);
  },
  async clear() {
    await (await db()).runAsync('DELETE FROM outbox');
  },
};

export const sqliteCache: CacheStore = {
  async read<T>(key: string) {
    const row = await (await db()).getFirstAsync<{ data: string; saved_at: string }>('SELECT data, saved_at FROM cache WHERE key = ?', key);
    return row ? { data: JSON.parse(row.data) as T, saved_at: row.saved_at } : null;
  },
  async write(key, data, savedAt) {
    await (await db()).runAsync(
      'INSERT INTO cache (key, data, saved_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET data = excluded.data, saved_at = excluded.saved_at',
      key, JSON.stringify(data), savedAt,
    );
  },
  async remove(key) {
    await (await db()).runAsync('DELETE FROM cache WHERE key = ?', key);
  },
  async clear() {
    await (await db()).runAsync('DELETE FROM cache');
  },
};

// Preferences of this phone (the language), kept across sign-outs. Never
// anything about a person or a company.
export async function getPref(key: 'language') {
  const row = await (await db()).getFirstAsync<{ value: string }>('SELECT value FROM prefs WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setPref(key: 'language', value: string) {
  await (await db()).runAsync(
    'INSERT INTO prefs (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value,
  );
}
