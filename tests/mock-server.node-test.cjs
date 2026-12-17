const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createMockServer } = require('./mock-server.cjs');

test('synthetic login, company discovery and logout follow the session contract', async () => {
  const server = createMockServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port + '/admin/api/v1';
  try {
    const post = (path, body, headers = {}) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
    const denied = await post('/login', { login: 'driver', password: 'wrong' });
    assert.equal(denied.status, 422);
    assert.equal((await denied.json()).errors.login[0], 'The provided credentials are incorrect.');
    const login = await post('/login', { login: 'driver', password: 'example-only' });
    assert.equal(login.status, 200);
    const auth = { Authorization: 'Bearer ' + (await login.json()).token };
    const me = await fetch(base + '/me', { headers: auth });
    assert.equal(me.status, 200);
    assert.equal((await me.json()).companies[0].id, 7);
    assert.equal((await post('/logout', {}, auth)).status, 403);
    assert.equal((await post('/logout', {}, { ...auth, 'X-Company-Id': '7' })).status, 200);
    assert.equal((await fetch(base + '/me', { headers: auth })).status, 401);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
