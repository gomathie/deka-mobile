// Synthetic test server. It only listens on loopback and is never an ERP server.
const http = require('node:http');

function createMockServer() {
  let signedIn = false;
  const token = 'synthetic-test-token';
  return http.createServer(async (req, res) => {
    const send = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    };
    if (req.method === 'POST' && req.url === '/admin/api/v1/login') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      let body;
      try { body = JSON.parse(raw); } catch { return send(400, { message: 'Invalid request.' }); }
      if (body.login !== 'driver' || body.password !== 'example-only') {
        return send(422, { message: 'The given data was invalid.', errors: { login: ['The provided credentials are incorrect.'] } });
      }
      signedIn = true;
      return send(200, { token, token_type: 'Bearer', user: { id: 1, name: 'Example Driver', email: 'driver@example.test' } });
    }
    if (!signedIn || req.headers.authorization !== 'Bearer ' + token) {
      return send(401, { message: 'Unauthenticated.' });
    }
    // Company discovery is intentionally possible before a company is selected.
    if (req.method === 'GET' && req.url === '/admin/api/v1/me') {
      return send(200, { user: { id: 1, name: 'Example Driver', email: 'driver@example.test', username: 'driver', locale: 'en' }, companies: [{ id: 7, name: 'Example Company', currency: 'GHS' }], default_company_id: 7, capabilities: { 7: { owner_home: false, approvals: [], driver: true, push: true } } });
    }
    if (req.headers['x-company-id'] !== '7') {
      return send(403, { message: 'Company access denied.' });
    }
    if (req.method === 'POST' && req.url === '/admin/api/v1/logout') {
      signedIn = false;
      return send(200, { message: 'Logout successful.' });
    }
    return send(404, { message: 'Mock endpoint not implemented.' });
  });
}

module.exports = { createMockServer };
