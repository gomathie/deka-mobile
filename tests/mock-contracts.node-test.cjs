const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createMockServer } = require('../mock/server.cjs');

let server;
let base;
before(async () => {
  server = createMockServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + server.address().port + '/admin/api/v1';
});
after(() => new Promise(resolve => server.close(resolve)));

async function signIn(login) {
  const res = await fetch(base + '/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login, password: 'example-only' }) });
  const token = (await res.json()).token;
  return (path, init = {}, company = 7) => fetch(base + path, {
    ...init,
    headers: { Authorization: 'Bearer ' + token, 'X-Company-Id': String(company), 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
}

test('the same Idempotency-Key and body returns the first answer; a different body is refused with 409', async () => {
  server.reset();
  const call = await signIn('owner');
  const pay = (amount, key) => call('/accounts/invoices/1048/pay', { method: 'POST', body: JSON.stringify({ amount, payment_date: '2026-12-18' }), headers: { 'Idempotency-Key': key } });
  const first = await pay('100', 'k-1');
  assert.equal(first.status, 200);
  const again = await pay('100', 'k-1');
  assert.equal(again.status, 200);
  assert.equal((await again.json()).data.amount_residual, '2350.0000');
  assert.equal((await pay('200', 'k-1')).status, 409);
});

test('a repeated shift with the same submission_key returns the stored shift', async () => {
  server.reset();
  const call = await signIn('owner');
  const shift = { submission_key: 's-1', manufacturing_order_id: 104, started_at: '2026-12-18T06:00:00+00:00', ended_at: '2026-12-18T14:00:00+00:00', good_quantity: 300, rejected_quantity: 4, materials: [{ product_id: 504, quantity: 24 }] };
  const post = body => call('/water-factory/shifts', { method: 'POST', body: JSON.stringify(body) });
  const created = await post(shift);
  assert.equal(created.status, 201);
  const repeat = await post(shift);
  assert.equal(repeat.status, 200);
  assert.deepEqual((await repeat.json()).data, (await created.json()).data);
  assert.equal((await post({ ...shift, good_quantity: 301 })).status, 409);
  assert.equal((await post({ ...shift, submission_key: 's-2', manufacturing_order_id: 103 })).status, 422);
});

test('only a quality approver may release a batch, and a failed check cannot be released', async () => {
  server.reset();
  const operator = await signIn('operator');
  assert.equal((await operator('/water-factory/batches/204/release', { method: 'POST', body: JSON.stringify({ results: [] }) }, 9)).status, 403);
  const owner = await signIn('owner');
  const results = [{ check_id: 1, passed: true }, { check_id: 2, passed: false }, { check_id: 3, passed: true, value: 0.3 }];
  const refused = await owner('/water-factory/batches/204/release', { method: 'POST', body: JSON.stringify({ results }) });
  assert.equal(refused.status, 422);
  assert.equal((await owner('/water-factory/batches/204/hold', { method: 'POST', body: JSON.stringify({ reason: 'Seal check failed' }) })).status, 200);
});

test('another company is refused and /me lists only the companies the person belongs to', async () => {
  const call = await signIn('office');
  const me = await (await call('/me')).json();
  assert.deepEqual(me.companies.map(c => c.id), [7, 9]);
  assert.equal(me.capabilities['9'].payments, false);
  const operator = await signIn('operator');
  assert.equal((await operator('/procedures', {}, 7)).status, 403);
});

test('invoice detail carries its lines, payment options list cash and bank, and the PDF is a PDF', async () => {
  server.reset();
  const call = await signIn('owner');
  const detail = await (await call('/accounts/invoices/1048?include=partner,currency,invoiceLines.product,invoiceLines.uom')).json();
  const lines = detail.data.invoice_lines.filter(l => l.display_type === 'product');
  assert.ok(lines.length > 0);
  assert.ok(detail.data.invoice_lines.some(l => l.display_type === 'tax'), 'the hidden balancing lines are there to hide');
  assert.equal(lines.reduce((sum, l) => sum + Number(l.price_total), 0).toFixed(2), Number(detail.data.amount_total).toFixed(2));
  const options = (await (await call('/accounts/invoices/1048/payment-options')).json()).data;
  assert.ok(options.journals.length > 0);
  assert.ok(options.journals.every(j => ['cash', 'bank'].includes(j.type)));
  assert.ok(options.journals.some(j => j.id === options.default_journal_id));
  assert.equal(options.amount_due, detail.data.amount_residual);
  const pdf = await call('/accounts/invoices/1048/pdf');
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString('latin1'), '%PDF-');
  assert.equal((await call('/accounts/invoices/999999/pdf')).status, 404);
});
