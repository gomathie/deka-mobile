const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createMockServer } = require('./mock-server.cjs');

test('the app client discovers the company and revokes its session on logout', async t => {
  const { createSession } = await import('../src/lib/session.ts');
  const server = createMockServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port + '/admin/api/v1';
  let token = null;
  let signedOut = false;
  const session = createSession(base, {
    read: async () => token,
    save: async value => { token = value; },
    wipe: async () => { token = null; },
  }, () => { signedOut = true; });
  await assert.rejects(session.login('driver', 'wrong'), /provided credentials are incorrect/);
  assert.equal(token, null);
  await session.login('driver', 'example-only');
  assert.equal(session.company, 7);
  assert.equal(session.access.driver, true);
  const authorization = 'Bearer ' + token;
  await session.logout();
  assert.equal(token, null);
  assert.equal(signedOut, true);
  assert.equal((await fetch(base + '/me', { headers: { authorization } })).status, 401);
});
