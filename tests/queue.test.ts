import { createQueue, MAX_SERVER_ATTEMPTS, memoryQueueStore, type QueueKind } from '../src/lib/queue';
import { RequestError } from '../src/lib/session';

function fixture(company: number | undefined = 7) {
  const store = memoryQueueStore();
  const send = jest.fn(async (_path: string, _init: unknown): Promise<unknown> => ({}));
  let n = 0;
  const state = { company };
  const queue = createQueue(store, { send, company: () => state.company, uuid: () => 'key-' + ++n });
  const count = (label: string) =>
    queue.add('stock_count', { method: 'PATCH', path: '/inventories/quantities/1', body: { counted_quantity: 4 }, label });
  return { queue, send, state, count };
}

it('sends waiting writes in the order they were made, each with its own Idempotency-Key', async () => {
  const { queue, send, count } = fixture();
  await count('first');
  await count('second');
  expect(await queue.flush()).toEqual({ sent: 2, refused: 0, stopped: false });
  expect(send.mock.calls.map(call => call[1])).toEqual([
    { method: 'PATCH', body: { counted_quantity: 4 }, key: 'key-1' },
    { method: 'PATCH', body: { counted_quantity: 4 }, key: 'key-2' },
  ]);
  expect(await queue.items()).toEqual([]);
});

it('keeps a refused write with the server message and goes on with the next one', async () => {
  const { queue, send, count } = fixture();
  await count('first');
  await count('second');
  send.mockRejectedValueOnce(new RequestError(422, 'This count needs review.'));
  expect(await queue.flush()).toEqual({ sent: 1, refused: 1, stopped: false });
  const [kept] = await queue.items();
  expect(kept).toMatchObject({ label: 'first', state: 'refused', status: 422, error: 'This count needs review.' });
});

it('never retries a refused write by itself', async () => {
  const { queue, send, count } = fixture();
  await count('first');
  send.mockRejectedValueOnce(new RequestError(409, 'Key reused with a different body.'));
  await queue.flush();
  await queue.flush();
  expect(send).toHaveBeenCalledTimes(1);
});

it('sends a refused write again only when the person asks, with the same key', async () => {
  const { queue, send, count } = fixture();
  await count('first');
  send.mockRejectedValueOnce(new RequestError(403, 'Not allowed.'));
  await queue.flush();
  await queue.retry('key-1');
  await queue.flush();
  expect(send.mock.calls[1][1]).toMatchObject({ key: 'key-1' });
  expect(await queue.items()).toEqual([]);
});

it('stops at a network failure so later writes never overtake earlier ones', async () => {
  const { queue, send, count } = fixture();
  await count('first');
  await count('second');
  send.mockRejectedValueOnce(new TypeError('Network request failed'));
  expect(await queue.flush()).toEqual({ sent: 0, refused: 0, stopped: true });
  expect(send).toHaveBeenCalledTimes(1);
  const items = await queue.items();
  expect(items.map(item => [item.label, item.state, item.attempts])).toEqual([['first', 'waiting', 0], ['second', 'waiting', 0]]);
});

it(`gives up after ${MAX_SERVER_ATTEMPTS} server errors and shows the write instead of retrying forever`, async () => {
  const { queue, send, count } = fixture();
  await count('first');
  send.mockRejectedValue(new RequestError(503, 'Unavailable'));
  for (let i = 0; i < MAX_SERVER_ATTEMPTS + 2; i++) await queue.flush();
  expect(send).toHaveBeenCalledTimes(MAX_SERVER_ATTEMPTS);
  expect((await queue.items())[0]).toMatchObject({ state: 'refused', status: 503, attempts: MAX_SERVER_ATTEMPTS });
});

it('stops replaying when the session ends with a 401', async () => {
  const { queue, send, count } = fixture();
  await count('first');
  await count('second');
  send.mockRejectedValueOnce(new RequestError(401, 'session'));
  expect(await queue.flush()).toMatchObject({ stopped: true });
  expect(send).toHaveBeenCalledTimes(1);
});

it("keeps another company's writes until that company is open", async () => {
  const { queue, send, state, count } = fixture();
  await count('company seven');
  state.company = 9;
  await queue.flush();
  expect(send).not.toHaveBeenCalled();
  state.company = 7;
  await queue.flush();
  expect(send).toHaveBeenCalledTimes(1);
});

it('refuses to queue money: only stock counts and shift production may wait offline', async () => {
  const { queue } = fixture();
  for (const kind of ['payment', 'expense', 'invoice', 'transfer_validation', 'batch_release']) {
    await expect(queue.add(kind as QueueKind, { method: 'POST', path: '/x', body: {}, label: kind })).rejects.toThrow('not queueable');
  }
});

it('runs one replay at a time', async () => {
  const { queue, send, count } = fixture();
  await count('first');
  let release!: () => void;
  send.mockReturnValueOnce(new Promise(done => { release = () => done({}); }));
  const a = queue.flush();
  const b = queue.flush();
  const c = queue.flush();
  expect(b).toBe(c);
  release();
  await Promise.all([a, b, c]);
  expect(send).toHaveBeenCalledTimes(1);
});

// Review finding: a count saved online while a replay ran waited for the next trigger.
it('sends an entry added while a replay runs, in the pass that follows it', async () => {
  const { queue, send, count } = fixture();
  await count('first');
  let release!: () => void;
  send.mockReturnValueOnce(new Promise(done => { release = () => done({}); }));
  const running = queue.flush();
  await Promise.resolve();
  await count('second');
  const next = queue.flush();
  release();
  await running;
  expect(await next).toEqual({ sent: 1, refused: 0, stopped: false });
  expect(send).toHaveBeenCalledTimes(2);
  expect(await queue.items()).toEqual([]);
});
