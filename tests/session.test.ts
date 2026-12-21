import { createSession } from '../src/lib/session';

function fixture(ids = [7]) {
  let token: string | null = null;
  const wipe = jest.fn(async () => { token = null; });
  const signedOut = jest.fn();
  const client = createSession('https://example.test', {
    read: async () => token, save: async value => { token = value; }, wipe,
  }, signedOut);
  const http = jest.spyOn(globalThis, 'fetch');
  function reply(status: number, data: unknown) {
    http.mockResolvedValueOnce({ status, ok: status === 200, json: async () => data } as Response);
  }
  async function login() {
    reply(200, { token: 'fixture' });
    reply(200, { companies: ids.map(id => ({ id })), capabilities: { 7: { owner_home: true } } });
    await client.login('office', 'example');
  }
  const saveToken = (value: string) => { token = value; };
  return { client, login, reply, wipe, signedOut, http, saveToken };
}

afterEach(() => { jest.restoreAllMocks(); });

it('discovers companies without a company header and selects the only company', async () => {
  const { client, login, http, reply } = fixture();
  await login();
  expect(http.mock.calls[1][1]?.headers).toEqual({ Accept: 'application/json', 'Accept-Language': 'en', Authorization: 'Bearer fixture' });
  expect(client.access?.owner_home).toBe(true);
  reply(200, []);
  await client.request('/attention');
  expect(http.mock.calls[2][1]?.headers).toMatchObject({ 'X-Company-Id': '7' });
});

it('requires an allowed company before making business requests', async () => {
  const { client, login } = fixture([7, 9]);
  await login();
  expect(() => client.request('/attention')).toThrow('scope');
  expect(() => client.choose(8)).toThrow('company');
  client.choose(9);
  expect(client.company).toBe(9);
  expect(client.access).toBeUndefined();
});

it('shows the login refusal without storing a session', async () => {
  const { client, reply } = fixture();
  reply(422, { errors: { login: ['Incorrect details'] } });
  await expect(client.login('office', 'wrong')).rejects.toThrow('Incorrect details');
  expect(await client.restore()).toBeUndefined();
});

it('keeps a 403 refusal separate from a 401 session wipe', async () => {
  const { client, login, wipe, signedOut, reply } = fixture();
  await login();
  reply(403, { message: 'Access denied' });
  await expect(client.request('/attention')).rejects.toThrow('Access denied');
  expect(wipe).not.toHaveBeenCalled();
  reply(401, {});
  await expect(client.request('/attention')).rejects.toThrow('session');
  expect(wipe).toHaveBeenCalledTimes(1);
  expect(signedOut).toHaveBeenCalledTimes(1);
  expect(client.company).toBeUndefined();
});

it('clears local data even if logout fails offline', async () => {
  const { client, login, wipe, http } = fixture();
  await login();
  http.mockRejectedValueOnce(new Error('offline'));
  await expect(client.logout()).rejects.toThrow('offline');
  expect(wipe).toHaveBeenCalledTimes(1);
});

it('ignores a late 401 from a previous session', async () => {
  const { client, login, http, reply } = fixture();
  await login();
  let resolve!: (response: Response) => void;
  http.mockReturnValueOnce(new Promise(done => { resolve = done; }));
  const pending = client.request('/attention');
  await Promise.resolve();
  reply(200, {});
  await client.logout();
  await login();
  resolve({ status: 401 } as Response);
  await expect(pending).rejects.toThrow('session');
  expect(client.company).toBe(7);
});

it('resumes offline from the last profile, and a 401 on the next call still wipes it', async () => {
  const { client, wipe, signedOut, reply, saveToken } = fixture();
  saveToken('fixture');
  client.resume({ profile: { user: { id: 1, language: 'en', name: 'A' }, companies: [{ id: 7, name: 'N', currency: 'GHS' }], capabilities: {} }, company: 7 });
  expect(client.company).toBe(7);
  reply(401, {});
  await expect(client.request('/attention')).rejects.toThrow('session');
  expect(wipe).toHaveBeenCalledTimes(1);
  expect(signedOut).toHaveBeenCalledTimes(1);
  expect(client.company).toBeUndefined();
});

it('switches only to a company the server listed', async () => {
  const { client, login } = fixture([7, 9]);
  await login();
  client.choose(7);
  client.choose(9);
  expect(client.company).toBe(9);
  expect(() => client.choose(8)).toThrow('company');
});

// Invoice PDF (07): the file comes through the same headers and the same 401
// rule as data, so the token is never put in a download link.
it('downloads a file with the session headers, and a 401 on it still wipes', async () => {
  const { client, login, http, wipe } = fixture();
  await login();
  const bytes = new Uint8Array([37, 80, 68, 70]).buffer;
  http.mockResolvedValueOnce({ status: 200, ok: true, arrayBuffer: async () => bytes } as Response);
  await expect(client.file('/accounts/invoices/1048/pdf')).resolves.toBe(bytes);
  const [url, init] = http.mock.calls[2];
  expect(url).toBe('https://example.test/accounts/invoices/1048/pdf');
  expect(String(url)).not.toContain('fixture');
  expect(init?.headers).toMatchObject({ Authorization: 'Bearer fixture', 'X-Company-Id': '7', Accept: 'application/pdf, application/json' });
  http.mockResolvedValueOnce({ status: 401, ok: false, json: async () => ({}) } as Response);
  await expect(client.file('/accounts/invoices/1048/pdf')).rejects.toThrow('session');
  expect(wipe).toHaveBeenCalledTimes(1);
});
