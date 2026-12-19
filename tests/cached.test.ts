import { memoryCache, readThrough } from '../src/lib/cached';
import { RequestError } from '../src/lib/session';

const at = (iso: string) => () => new Date(iso);

it('shows the last copy with the time it was saved when the phone is offline', async () => {
  const cache = memoryCache();
  await readThrough(cache, 'invoices', async () => ['INV-1'], { now: at('2026-12-18T08:42:00Z') });
  const offline = await readThrough(cache, 'invoices', async () => { throw new TypeError('Network request failed'); });
  expect(offline).toEqual({ data: ['INV-1'], savedAt: '2026-12-18T08:42:00.000Z', fromCache: true });
});

it('never covers a refusal with an old copy', async () => {
  const cache = memoryCache();
  await readThrough(cache, 'invoices', async () => ['INV-1']);
  await expect(readThrough(cache, 'invoices', async () => { throw new RequestError(403, 'Not allowed'); })).rejects.toThrow('Not allowed');
});

// Why: a procedure taken back on the web must not return on a phone offline (lead, 2026-12-19).
it('forgets the copy of something that is gone, and only of that', async () => {
  const cache = memoryCache();
  await readThrough(cache, 'procedure:3', async () => 'old steps');
  await readThrough(cache, 'procedure:4', async () => 'kept steps');
  await expect(readThrough(cache, 'procedure:3', async () => { throw new RequestError(404, 'Not found.'); })).rejects.toThrow('Not found.');
  await expect(readThrough(cache, 'procedure:3', async () => { throw new TypeError('offline'); })).rejects.toThrow('offline');
  expect((await cache.read('procedure:4'))?.data).toBe('kept steps');
});

it('fails plainly offline when nothing was saved before', async () => {
  await expect(readThrough(memoryCache(), 'x', async () => { throw new TypeError('offline'); })).rejects.toThrow('offline');
});

it('keeps only what the caller allows, such as a procedure without its short-lived links', async () => {
  const cache = memoryCache();
  await readThrough(cache, 'p', async () => ({ url: 'https://files.example.test/a?sig=1', name: 'a' }), {
    keep: data => ({ ...data, url: undefined }),
  });
  expect((await cache.read<{ url?: string }>('p'))?.data.url).toBeUndefined();
});
