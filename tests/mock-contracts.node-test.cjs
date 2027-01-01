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
  const options = (await (await call('/water-factory/shifts/form-options')).json()).data;
  const product = options.products.find(p => p.components.some(c => c.needs_lot));
  const produced_on = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const shift = {
    submission_key: 's-1', product_id: product.id, produced_on, shift_name: options.shift_names[0], good_quantity: 300, rejected_quantity: 4,
    film_lot_id: product.components.find(c => c.needs_lot).lots[0].id, materials: product.components.map(c => ({ product_id: c.product_id, quantity: 24 })),
  };
  const post = body => call('/water-factory/shifts', { method: 'POST', body: JSON.stringify(body) });
  const errors = async body => { const res = await post({ ...body, submission_key: 'other' }); return [res.status, Object.keys((await res.json()).errors)]; };
  const created = await post(shift);
  assert.equal(created.status, 201);
  const repeat = await post(shift);
  assert.equal(repeat.status, 200);
  assert.deepEqual((await repeat.json()).data, (await created.json()).data);
  assert.equal((await post({ ...shift, good_quantity: 301 })).status, 409);
  assert.deepEqual(await errors(shift), [422, ['shift_name']], 'the same shift cannot be recorded twice');
  const other = { ...shift, shift_name: options.shift_names[1] };
  assert.deepEqual(await errors({ ...other, good_quantity: 0 }), [422, ['good_quantity']]);
  assert.deepEqual(await errors({ ...other, materials: other.materials.slice(1) }), [422, ['materials']]);
  assert.deepEqual(await errors({ ...other, manufacturing_order_id: 104 }), [422, ['manufacturing_order_id']]);
});

test('only a quality approver may release a batch, and a failed check cannot be released', async () => {
  server.reset();
  const operator = await signIn('operator');
  assert.equal((await operator('/water-factory/batches/204/release', { method: 'POST', body: JSON.stringify({ results: [] }) }, 9)).status, 403);
  const owner = await signIn('owner');
  const list = async () => (await (await owner('/water-factory/batches?filter[quality_state]=held')).json());
  const first = await list();
  assert.equal(first.meta.total, first.data.length);
  assert.equal(typeof first.data[0].lot.product, 'string');
  const { checks } = (await (await owner('/water-factory/batches/204')).json()).data;
  const send = (action, body) => owner('/water-factory/batches/204/' + action, { method: 'POST', body: JSON.stringify(body) });
  const results = passed => checks.map((check, i) => ({ check_id: check.id, passed: i > 0 || passed }));
  const refused = await send('release', { results: results(false) });
  assert.equal(refused.status, 422);
  assert.ok((await refused.json()).errors.results);
  assert.equal((await send('hold', { reason: 'Seal check failed' })).status, 200);
  const after = (await list()).data;
  assert.equal(after.length, first.data.length, 'a held batch still waits for its release');
  assert.equal(after.find(row => row.lot.id === 204).reason, 'Seal check failed');
  assert.equal(first.data.find(row => row.lot.id === 204).reason, null);
  assert.equal((await send('release', { results: results(true) })).status, 200);
  assert.ok((await (await send('release', { results: results(true) })).json()).errors.lot);
  assert.equal((await list()).data.length, first.data.length - 1);
});

test('approvals come oldest first with the actions the server allows, and the Overview is refused without its right', async () => {
  server.reset();
  const owner = await signIn('owner');
  const { data } = await (await owner('/approvals')).json();
  assert.deepEqual(data.map(a => a.requested_at), data.map(a => a.requested_at).sort());
  const noVehicle = data.find(a => a.actions.length === 1);
  assert.deepEqual([noVehicle.type, ...noVehicle.actions], ['vehicle_booking', 'refuse']);
  assert.ok(noVehicle.starts_at && noVehicle.ends_at);
  const attention = (await (await owner('/attention')).json()).data;
  assert.ok(attention.every(item => item.type === 'approvals' || item.type === item.id));
  const office = await signIn('office');
  assert.equal((await office('/attention')).status, 403);
  assert.equal((await office('/dashboard/today')).status, 403);
  assert.deepEqual((await (await office('/approvals')).json()).data.map(a => a.type), ['expense']);
});

test('more than is due is accepted and the invoice is paid', async () => {
  server.reset();
  const call = await signIn('owner');
  const res = await call('/accounts/invoices/1045/pay', { method: 'POST', body: JSON.stringify({ amount: '1000', payment_date: '2026-12-18' }), headers: { 'Idempotency-Key': 'k-over' } });
  assert.equal(res.status, 200);
  const { data } = await res.json();
  assert.deepEqual([data.amount_residual, data.payment_state], ['0.0000', 'paid']);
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

// The contract of 2026-12-20 04:14: also for a full payment, where the
// invoice is closed by the time the repeat arrives.
test('a repeated full payment answers 200 with the document and books nothing', async () => {
  server.reset();
  const call = await signIn('owner');
  const pay = key => call('/accounts/invoices/1048/pay', { method: 'POST', body: JSON.stringify({ amount: '2450', payment_date: '2026-12-18' }), headers: { 'Idempotency-Key': key } });
  assert.equal((await pay('k-full')).status, 200);
  const again = await pay('k-full');
  assert.equal(again.status, 200);
  const { data } = await again.json();
  assert.deepEqual([data.amount_residual, data.payment_state], ['0.0000', 'paid']);
});

test('the repeated answer shows the document as it is now, not as it was', async () => {
  server.reset();
  const call = await signIn('owner');
  const pay = (amount, key) => call('/accounts/invoices/1048/pay', { method: 'POST', body: JSON.stringify({ amount, payment_date: '2026-12-18' }), headers: { 'Idempotency-Key': key } });
  await pay('100', 'k-a');
  await pay('300', 'k-b');
  assert.equal((await (await pay('100', 'k-a')).json()).data.amount_residual, '2050.0000');
});

test('a payment state is compared exactly, so part-paid invoices must be asked for', async () => {
  server.reset();
  const call = await signIn('owner');
  const states = async filter => new Set((await (await call('/accounts/invoices?filter[payment_state]=' + filter)).json()).data.map(i => i.payment_state));
  assert.deepEqual([...await states('not_paid')], ['not_paid']);
  assert.ok((await states('not_paid,partial')).has('partial'));
});

test('one text finds a product by name, code or barcode, and an invoice by number or customer', async () => {
  server.reset();
  const call = await signIn('owner');
  const found = async path => (await (await call(path)).json()).data.map(row => row.id);
  for (const text of ['packing', 'pt-100', '4500017']) assert.deepEqual(await found('/inventories/products?filter[search]=' + text), [501]);
  assert.deepEqual(await found('/inventories/products?filter[barcode]=6001234500017'), [501]);
  assert.deepEqual(await found('/inventories/products?filter[barcode]=60012345'), []);
  // A box's own code finds its product; one code may belong to two products.
  assert.deepEqual(await found('/inventories/products?filter[barcode]=6001234500918'), [501]);
  assert.deepEqual((await found('/inventories/products?filter[barcode]=6001234500925')).sort(), [501, 503]);
  assert.ok((await found('/accounts/invoices?filter[search]=oak')).includes(1048));
  assert.deepEqual(await found('/accounts/invoices?filter[search]=1048'), [1048]);
});

test('stock has one row for each lot, also in the same place', async () => {
  server.reset();
  const call = await signIn('owner');
  const rows = (await (await call('/inventories/quantities?filter[product_id]=504&include=product,location,lot')).json()).data;
  assert.deepEqual(rows.map(r => [r.location.id, r.lot.name]), [[1, 'FILM-0071'], [1, 'FILM-0072']]);
});

// Water factory gate, as agreed in plan 13 §8a (stand-in until GF-11).
test('a gate load makes a new driver once, warns below zero, and replays its key', async () => {
  server.reset();
  const call = await signIn('loader');
  const now = new Date().toISOString();
  const load = (body, key) => call('/water-factory/gate/loads', { method: 'POST', body: JSON.stringify(body), headers: { 'Idempotency-Key': key } }, 9);
  const body = { product_id: 601, quantity: 300, customer_id: null, registration: 'gt  7730-25', driver: { name: 'Kojo Badu' }, loaded_at: now };
  const first = await (await load(body, 'g-1')).json();
  assert.equal(first.data.registration, 'GT 7730-25');
  assert.equal(first.warnings.length, 1);
  await load(body, 'g-1');
  const drivers = (await (await call('/water-factory/gate/drivers?filter[search]=kojo', {}, 9)).json()).data;
  assert.deepEqual(drivers.map(d => d.name), ['Kojo Badu']);
  // No gate/vehicles on the server (lead, 2026-12-22): the drivers' search finds a lorry by its last vehicle.
  const vehicles = (await (await call('/water-factory/gate/drivers?filter[search]=7730', {}, 9)).json()).data;
  assert.equal(vehicles[0].id, drivers[0].id);
  assert.equal((await call('/water-factory/gate/drivers?filter[search]=gt', {}, 9)).status, 422);
  // filter[customer_id] (lead, dekaerp 28a15d5ae): a business buyer's driver has his own name.
  const ofBuyer = (await (await call('/water-factory/gate/drivers?filter[customer_id]=45', {}, 9)).json()).data;
  assert.deepEqual(ofBuyer.map(d => d.name), ['Yaw Boateng']);
  const old = new Date(Date.now() - 73 * 3600 * 1000).toISOString();
  assert.equal((await load({ ...body, loaded_at: old }, 'g-2')).status, 422);
});

test('a paid sale never loads more than is left', async () => {
  server.reset();
  const call = await signIn('loader');
  const post = (quantity, key) => call('/water-factory/gate/sales/802/loads', { method: 'POST', body: JSON.stringify({ quantity, registration: 'GR 1102-24', gate_driver_id: 62, loaded_at: new Date().toISOString() }), headers: { 'Idempotency-Key': key } }, 9);
  assert.equal((await post(181, 's-1')).status, 422);
  assert.equal((await post(180, 's-2')).status, 201);
  const left = (await (await call('/water-factory/gate/sales?filter[to_load]=1', {}, 9)).json()).data.map(s => s.id);
  assert.ok(!left.includes(802));
});

test('only someone with the right records money for a guard, by id or by name', async () => {
  server.reset();
  const guard = await signIn('guard');
  const boss = await signIn('supervisor');
  const money = (call, body, key) => call('/water-factory/gate/collections', { method: 'POST', body: JSON.stringify({ amount: '500', method: 'cash', collected_at: new Date().toISOString(), ...body }), headers: { 'Idempotency-Key': key } }, 9);
  assert.equal((await money(guard, { collected_by_name: 'Kofi' }, 'c-1')).status, 403);
  assert.equal((await guard('/water-factory/gate/security-people', {}, 9)).status, 403);
  assert.equal((await money(boss, { collected_by_id: 6, collected_by_name: 'Kofi' }, 'c-2')).status, 422);
  const made = await (await money(boss, { collected_by_id: 6 }, 'c-3')).json();
  assert.equal(made.data.source, 'reported_by_phone');
  const answer = await (await guard('/water-factory/gate/collections?mine=1', {}, 9)).json();
  assert.ok(answer.data.some(row => row.id === made.data.id));
  // Mobile Money is taken for a load (lead, v1.25.14); cash may come without one.
  assert.equal((await money(guard, { method: 'mobile_money', reference: 'MM-9' }, 'c-4')).status, 422);
  assert.equal((await money(guard, { method: 'mobile_money', reference: 'MM-9', gate_load_id: 902 }, 'c-5')).status, 201);
  // The total held is the server's figure (lead, §8a), a string.
  assert.equal(typeof answer.meta.total_held, 'string');
});

test('a gate sale takes the price from DEKA and refuses credit off the list', async () => {
  server.reset();
  const call = await signIn('cashier');
  const quote = (await (await call('/water-factory/gate/quote?customer_id=45&product_id=601&quantity=10', {}, 9)).json()).data;
  assert.deepEqual([quote.total, quote.may_be_on_credit], ['115.00', true]);
  const sell = (body, key) => call('/water-factory/gate/sales', { method: 'POST', body: JSON.stringify({ product_id: 601, quantity: 10, ...body }), headers: { 'Idempotency-Key': key } }, 9);
  assert.equal((await sell({ customer_id: 44, payment: 'credit' }, 'x-1')).status, 422);
  assert.equal((await sell({ customer_id: null, payment: 'mobile_money', reference: 'MM1' }, 'x-3')).status, 422);
  const sold = await (await sell({ customer_id: null, payment: 'cash', journal_id: 21, registration: 'GR 1', driver: { name: 'Ama' } }, 'x-2')).json();
  assert.ok(sold.data.invoice.name.startsWith('INV-'));
});

// Owner, 2026-12-26 (dekaerp bf9a6e8f7): with no buyer chosen the driver is the
// buyer, with a contact of his own made once; nobody named stays walk-in.
test('a gate sale with no buyer makes the driver the buyer, once', async () => {
  server.reset();
  const call = await signIn('cashier');
  const sell = (body, key) => call('/water-factory/gate/sales', { method: 'POST', body: JSON.stringify({ product_id: 601, quantity: 2, customer_id: null, payment: 'cash', journal_id: 21, registration: 'GR 7', ...body }), headers: { 'Idempotency-Key': key } }, 9);
  assert.equal((await sell({ driver: { name: 'Esi Mensah' } }, 'd-1')).status, 201);
  assert.equal((await sell({ driver: { name: 'Esi Mensah' } }, 'd-2')).status, 201);
  const found = (await (await call('/water-factory/gate/customers?filter[search]=esi mensah', {}, 9)).json()).data;
  assert.deepEqual(found.map(c => c.name), ['Esi Mensah']);
});

test('a handover takes held money once; the server works out the difference', async () => {
  server.reset();
  const call = await signIn('cashier');
  const held = (await (await call('/water-factory/gate/collections?filter[state]=held', {}, 9)).json()).data;
  assert.ok(held.every(row => row.collected_by && row.state === 'held'));
  const ids = held.map(row => row.id);
  const hand = key => call('/water-factory/handovers', { method: 'POST', body: JSON.stringify({ collection_ids: ids, counted: '1450', journal_id: 21 }), headers: { 'Idempotency-Key': key } }, 9);
  const over = await call('/water-factory/handovers', { method: 'POST', body: JSON.stringify({ collection_ids: ids, counted: '9999', journal_id: 21 }), headers: { 'Idempotency-Key': 'h-0' } }, 9);
  assert.equal(over.status, 422);
  const done = (await (await hand('h-1')).json()).data;
  assert.deepEqual([done.recorded, done.difference], ['1500.00', '50.00']);
  assert.equal((await hand('h-2')).status, 422);
});

// Why: Route B (plan 13 GF-6): a load without invoice waits, and is invoiced
// once from its own order; a second call returns it, never a second invoice.
test('a load without invoice waits, then is invoiced once', async () => {
  server.reset();
  const call = await signIn('cashier');
  const list = async () => (await (await call('/water-factory/gate/loads?filter[invoice]=waiting', {}, 9)).json()).data;
  const before = await list();
  assert.ok(before.length >= 1 && before[0].product && 'payment_state' in before[0] && typeof before[0].quantity === 'string');
  const walkIn = before.find(row => !row.customer);
  const make = (body, key) => call(`/water-factory/gate/loads/${walkIn.id}/invoice`, { method: 'POST', body: JSON.stringify(body), headers: { 'Idempotency-Key': key } }, 9);
  assert.equal(walkIn.payment_state, 'with_security');
  assert.equal((await make({ on_credit: true }, 'i-0')).status, 422);
  const first = (await (await make({}, 'i-1')).json()).data;
  const again = (await (await make({}, 'i-2')).json()).data;
  assert.equal(again.invoice.name, first.invoice.name);
  assert.equal((await list()).length, before.length - 1);
});

// Why: plan 13 §6.6: the day closes once on the floor count; the server works
// out expected and difference, and a second close returns the closed day.
test('a factory day closes once on the floor count', async () => {
  server.reset();
  const call = await signIn('supervisor');
  const day = (await (await call('/water-factory/days/today', {}, 9)).json()).data;
  assert.equal(day.state, 'open');
  const close = (body, key) => call(`/water-factory/days/${day.date}/close`, { method: 'POST', body: JSON.stringify(body), headers: { 'Idempotency-Key': key } }, 9);
  assert.equal((await close({}, 'd-0')).status, 422);
  const closed = (await (await close({ floor_count: Number(day.expected_closing) - 5 }, 'd-1')).json()).data;
  assert.deepEqual([closed.state, closed.difference], ['closed', '-5']);
  assert.equal((await close({ floor_count: 1 }, 'd-2')).status, 200);
  assert.equal((await (await signIn('cashier'))('/water-factory/days/today', {}, 9)).status, 403);
});

// Why: plan 13 §6.7 (names from the lead, 2026-12-21): decided once with a
// reason; a surplus is only written off; a charge names a person from the list.
test('a difference is decided once, by a manager', async () => {
  server.reset();
  const call = await signIn('supervisor');
  const open = (await (await call('/water-factory/differences?filter[state]=open', {}, 9)).json()).data;
  const people = (await (await call('/water-factory/people', {}, 9)).json()).data;
  const over = open.find(row => row.kind.endsWith('_over'));
  const short = open.find(row => row.kind === 'money_short');
  const decide = (id, body, key) => call(`/water-factory/differences/${id}/decide`, { method: 'POST', body: JSON.stringify(body), headers: { 'Idempotency-Key': key } }, 9);
  assert.equal((await decide(over.id, { decision: 'charge', reason: 'x', charged_user_id: people[0].id }, 'f-0')).status, 422);
  assert.equal((await decide(over.id, { decision: 'write_off' }, 'f-1')).status, 422);
  assert.equal((await (await decide(over.id, { decision: 'write_off', reason: 'Counting error' }, 'f-2')).json()).data.state, 'written_off');
  assert.equal((await decide(over.id, { decision: 'write_off', reason: 'Again' }, 'f-3')).status, 422);
  assert.ok(people.length);
  // charged_user_id defaults to the suggested person (lead, GF-9).
  const charged = (await (await decide(short.id, { decision: 'charge', reason: 'Short at handover' }, 'f-4')).json()).data;
  assert.deepEqual(charged.charged_to, short.person);
  assert.equal((await (await signIn('cashier'))('/water-factory/differences', {}, 9)).status, 403);
});

// Why: a decided difference may be undone (back to open) or changed, with a reason;
// a refused change keeps the old decision (lead, 2026-12-22).
test('a decided difference is undone or changed, never silently', async () => {
  server.reset();
  const call = await signIn('supervisor');
  const post = (id, action, body, key) => call(`/water-factory/differences/${id}/${action}`, { method: 'POST', body: JSON.stringify(body), headers: { 'Idempotency-Key': key } }, 9);
  assert.equal((await post(1102, 'undo', { reason: 'x' }, 'u-0')).status, 422);
  assert.equal((await post(1104, 'undo', { reason: '' }, 'u-1')).status, 422);
  const undone = (await (await post(1104, 'undo', { reason: 'Charged by mistake' }, 'u-2')).json()).data;
  assert.deepEqual([undone.state, undone.decided_by, undone.charged_to], ['open', null, null]);
  await post(1104, 'decide', { decision: 'charge', reason: 'Short', charged_user_id: 72 }, 'u-3');
  assert.equal((await post(1104, 'change', { decision: 'write_off' }, 'u-4')).status, 422);
  const still = (await (await call('/water-factory/differences?filter[state]=charged', {}, 9)).json()).data;
  assert.ok(still.some(row => row.id === 1104));
  const changed = (await (await post(1104, 'change', { decision: 'write_off', reason: 'Forgiven' }, 'u-5')).json()).data;
  assert.equal(changed.state, 'written_off');
});

// Why: plan 13 §6.1 to §6.3: a shift opens, gets materials and one bagger line
// at a time, is submitted once with its waste, and the bag return writes the
// bag check; a gap goes to the differences list. Every figure is the server's.
test('a gate-mode shift runs from opening to the bag check', async () => {
  server.reset();
  const call = await signIn('supervisor');
  const day = (await (await call('/water-factory/days/today', {}, 9)).json()).data;
  const write = (path, body, key, method = 'POST') => call(path, { method, body: JSON.stringify(body), headers: { 'Idempotency-Key': key } }, 9);
  const shift = (await (await write(`/water-factory/days/${day.date}/shifts`, { name: 'afternoon' }, 's-1')).json()).data;
  assert.equal(shift.state, 'open');
  assert.equal((await write(`/water-factory/days/${day.date}/shifts`, { name: 'afternoon' }, 's-2')).status, 422);
  const base = `/water-factory/shifts/${shift.id}`;
  assert.equal((await write(`${base}/issues`, { operator_id: 5, film_lot_ids: [503], outer_bags: 400 }, 's-3')).status, 201);
  assert.equal((await write(`${base}/bagger-lines/83`, { assigned: 10, unused: 20 }, 's-4', 'PUT')).status, 422);
  await write(`${base}/bagger-lines/83`, { assigned: 300, unused: 10 }, 's-5', 'PUT');
  assert.equal((await write(`${base}/submit`, {}, 's-6')).status, 422);
  const waste = (await (await write(`${base}/waste`, { waste: 5 }, 's-7', 'PUT')).json()).data;
  assert.deepEqual([waste.figures.finished, waste.figures.expected_return], ['290', '105']);
  assert.equal((await (await write(`${base}/submit`, {}, 's-8')).json()).data.state, 'submitted');
  const checked = (await (await write(`${base}/returns`, { outer_bags: 100 }, 's-9')).json()).data;
  assert.deepEqual(checked.bag_check, { expected_return: '105', actual_return: '100', difference: '-5' });
  const open = (await (await call('/water-factory/differences?filter[state]=open', {}, 9)).json()).data;
  assert.ok(open.some(row => row.kind === 'bags_short' && row.quantity === '5'));
});



test('a fleet booking is asked, decided, picked up and returned, following its actions', async () => {
  server.reset();
  const office = await signIn('office');
  const owner = await signIn('owner');
  const post = (call, path, body, key) => call(path, { method: 'POST', body: JSON.stringify(body), headers: { 'Idempotency-Key': key } });
  // Pick-up and return go as multipart, so the photos travel as files.
  const officeToken = async () => (await (await fetch(base + '/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'office', password: 'example-only' }) })).json()).token;
  const token = await officeToken();
  const form = (path, fields, key) => {
    const body = new FormData();
    for (const [name, value] of Object.entries(fields)) body.append(name, value);
    body.append('photos[]', new Blob(['x'], { type: 'image/jpeg' }), 'p.jpg');
    return fetch(base + path, { method: 'POST', body, headers: { Authorization: 'Bearer ' + token, 'X-Company-Id': '7', 'Idempotency-Key': key } });
  };
  const mine = (await (await office('/fleet/bookings?filter[mine]=1')).json()).data;
  assert.deepEqual(mine.map(b => b.id).sort(), [7001, 7002, 7003]);
  assert.equal(mine.find(b => b.id === 7001).actions.approve, false, 'a booker does not decide');
  assert.equal((await office('/fleet/bookings?filter[state]=requested')).status, 403, 'only a manager sees every request');
  const options = (await (await office('/fleet/booking-options')).json()).data;
  assert.ok(options.purposes.length && options.may_request === true && options.may_review === false);
  // Asking: the window, the purpose and the reason are checked; a vehicle must be free.
  const at = (days, hour) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return d.toISOString(); };
  assert.equal((await post(office, '/fleet/bookings', { starts_at: at(2, 8), ends_at: at(6, 8), purpose: 'bank', reason: 'x' }, 'b-1')).status, 422);
  assert.equal((await post(office, '/fleet/bookings', { starts_at: at(2, 8), ends_at: at(2, 10), purpose: 'bank', reason: '' }, 'b-2')).status, 422);
  const free = (await (await office(`/fleet/vehicles/free?from=${encodeURIComponent(at(0, 0))}&until=${encodeURIComponent(at(0, 23))}`)).json()).data;
  assert.ok(!free.some(v => v.id === 52), 'the approved Hilux is not free today');
  const asked = await post(office, '/fleet/bookings', { starts_at: at(2, 8), ends_at: at(2, 10), purpose: 'bank', reason: 'Deposit (demo)', vehicle_id: 53 }, 'b-3');
  assert.equal(asked.status, 201);
  assert.equal((await asked.json()).data.state, 'requested');
  // Deciding: only the manager; a refusal needs a reason.
  assert.equal((await post(office, '/fleet/bookings/7001/approve', { vehicle_id: 51 }, 'b-4')).status, 422);
  assert.equal((await post(owner, '/fleet/bookings/7001/refuse', { reason: '' }, 'b-5')).status, 422);
  const approved = (await (await post(owner, '/fleet/bookings/7001/approve', { vehicle_id: 51, note: 'Keys at the gate' }, 'b-6')).json()).data;
  assert.equal(approved.state, 'approved');
  assert.equal(approved.vehicle.id, 51);
  // Pick-up: the reading cannot go below the vehicle's last return.
  assert.equal((await form('/fleet/bookings/7002/check-out', { odometer: '38000', fuel: '75' }, 'b-7')).status, 422);
  const out = await form('/fleet/bookings/7002/check-out', { odometer: '38810.5', fuel: '75' }, 'b-8');
  assert.equal(out.status, 201);
  assert.equal((await out.json()).data.state, 'in_use');
  // Return: damage needs a note.
  assert.equal((await form('/fleet/bookings/7002/check-in', { odometer: '38900', fuel: '50', damage: '1' }, 'b-9')).status, 422);
  const back = (await (await form('/fleet/bookings/7002/check-in', { odometer: '38900', fuel: '50', damage: '1', note: 'Scratch on the door (demo)' }, 'b-10')).json()).data;
  assert.equal(back.state, 'returned');
  assert.equal(back.damage_reported, true);
  assert.deepEqual(back.actions, { cancel: false, check_out: false, check_in: false, approve: false, refuse: false, reschedule: false, driver: false });
  assert.equal((await (await signIn('driver'))('/fleet/bookings?filter[mine]=1')).status, 403, 'hidden without fleet_booking');
});

test('a draft sale from the outbox is stored once, priced by the server, and stays a quotation', async () => {
  server.reset();
  const call = await signIn('owner');
  const options = (await (await call('/sales/form-options')).json()).data;
  assert.ok(options.customers.length && options.products.length && options.default_payment_term_id);
  const post = (body, key) => call('/sales/orders', { method: 'POST', body: JSON.stringify(body), headers: { 'Idempotency-Key': key } });
  const order = { partner_id: options.customers[0].id, payment_term_id: options.default_payment_term_id, date_order: '2026-12-22', lines: [{ product_id: options.products[0].id, product_qty: '40' }] };
  assert.equal((await post({ ...order, lines: [] }, 's-1')).status, 422);
  assert.equal((await post({ ...order, lines: [{ product_id: options.products[0].id, product_qty: '0' }] }, 's-2')).status, 422);
  const first = await post(order, 's-3');
  assert.equal(first.status, 201);
  const made = (await first.json()).data;
  assert.equal(made.state, 'draft');
  assert.equal(made.lines[0].price_unit, Number(options.products[0].price_unit).toFixed(2));
  const again = (await (await post(order, 's-3')).json()).data;
  assert.equal(again.id, made.id, 'sent twice, stored once');
  assert.equal((await (await signIn('driver'))('/sales/form-options')).status, 403);
});

test('a booking row has the lead\'s final names, and a manager can choose a car for an approval', async () => {
  server.reset();
  const office = await signIn('office');
  const owner = await signIn('owner');
  const row = (await (await office('/fleet/bookings/7002')).json()).data;
  assert.deepEqual(row.purpose, { value: 'bank', label: 'Bank' });
  assert.equal(row.mine, true);
  assert.ok(!('decided_by' in row) && !('purpose_label' in row) && 'created_at' in row);
  const options = (await (await office('/fleet/booking-options')).json()).data;
  assert.deepEqual(Object.keys(options).sort(), ['may_request', 'may_review', 'purposes', 'vehicle_types']);
  const b = (await (await owner('/fleet/bookings/7002')).json()).data;
  const window = `from=${encodeURIComponent(b.starts_at)}&until=${encodeURIComponent(b.ends_at)}`;
  const without = (await (await owner('/fleet/vehicles/free?' + window)).json()).data.map(v => v.id);
  const withIt = (await (await owner('/fleet/vehicles/free?' + window + '&booking_id=7002')).json()).data;
  assert.ok(!without.includes(52) && withIt.some(v => v.id === 52), 'its own car is free for its approval');
  assert.deepEqual(Object.keys(withIt[0]).sort(), ['id', 'name', 'registration']);
  const cancel = await owner('/fleet/bookings/7001/cancel', { method: 'POST', body: JSON.stringify({}), headers: { 'Idempotency-Key': 'c-1' } });
  assert.equal(cancel.status, 422, 'a manager cancelling someone else\'s booking says why');
});

// Why: the driver routes follow the lead's contract (v1.25.19): only the driver's
// own trips, one 404 for every refusal, the server's actions on each row, and every
// write answering the whole trip again; the stop's outcome is its shipment's state.
// Why: a driver write kept offline carries the phone's own time (lead, v1.25.22);
// the server takes 72 hours back to 5 minutes ahead and refuses the rest.
test('a driver write takes the phone\'s time within 72 hours and refuses one outside', async () => {
  server.reset();
  const driver = await signIn('driver');
  const post = (body, key) => driver('/logistics/driver/trips/3001/start', { method: 'POST', body: JSON.stringify(body), headers: { 'Idempotency-Key': key } });
  const old = await post({ happened_at: new Date(Date.now() - 73 * 3600e3).toISOString() }, 'h-1');
  assert.equal(old.status, 422);
  assert.ok((await old.json()).errors.happened_at);
  assert.equal((await post({ happened_at: new Date(Date.now() + 60 * 60e3).toISOString() }, 'h-2')).status, 422, 'not in the future');
  const ok = await post({ happened_at: new Date(Date.now() - 2 * 3600e3).toISOString() }, 'h-3');
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).data.state, 'in_progress');
});

test('a driver starts a trip, delivers, fails a stop, adds fuel and reports a problem on the final names', async () => {
  server.reset();
  const driver = await signIn('driver');
  const owner = await signIn('owner');
  assert.equal((await owner('/logistics/driver/trips')).status, 404, 'not a driver: one 404');
  const list = (await (await driver('/logistics/driver/trips')).json()).data;
  assert.deepEqual(Object.keys(list[0]).sort(), ['actions', 'actual_end_at', 'actual_start_at', 'id', 'name', 'planned_end_at', 'planned_start_at', 'state', 'state_label', 'stops', 'vehicle']);
  assert.deepEqual(Object.keys(list[0].stops[0]).sort(), ['actions', 'contact_name', 'contact_phone', 'id', 'instructions', 'latitude', 'longitude', 'planned_arrival_at', 'sequence', 'shipment', 'state', 'type']);
  assert.deepEqual(list[0].actions, { start: true, complete: false, fuel: true, problem: true });
  const post = (path, body, key) => driver('/logistics/driver/trips/3001' + path, { method: 'POST', body: JSON.stringify(body), headers: { 'Idempotency-Key': key } });
  assert.equal((await post('/stops/3101/deliver', { recipient_name: 'Akos' }, 'd-0')).status, 422, 'not on the road yet');
  const started = await (await post('/start', {}, 's-1')).json();
  assert.equal(started.data.state, 'in_progress');
  assert.equal(started.data.stops[0].actions.deliver, true);
  assert.equal((await post('/start', {}, 's-1')).status, 200, 'a replay answers the stored row');
  assert.equal((await post('/stops/3101/deliver', {}, 'd-1')).status, 422);
  const delivered = await (await post('/stops/3101/deliver', { recipient_name: 'Akos Mensah', photo_base64: 'cGhvdG8=' }, 'd-2')).json();
  assert.equal(delivered.data.stops[0].shipment.state, 'delivered');
  assert.equal(delivered.data.stops[0].actions.deliver, false);
  const failed = await (await post('/stops/3102/fail', { reason: 'Shop closed' }, 'f-1')).json();
  assert.equal(failed.data.stops[1].shipment.state, 'failed_delivery');
  const low = await post('/fuel-entries', { litres: 40, amount: 600, odometer: 100, fuel_type: 'diesel' }, 'u-1');
  assert.equal(low.status, 422);
  assert.ok((await low.json()).errors.odometer);
  assert.equal((await post('/fuel-entries', { litres: 40, amount: 600, odometer: 48250.5, fuel_type: 'diesel' }, 'u-2')).status, 200);
  assert.equal((await post('/problems', { kind: 'delay', description: 'Traffic at Tema' }, 'p-1')).status, 200);
  assert.equal((await post('/problems', { kind: 'storm', description: 'x' }, 'p-2')).status, 422);
  assert.equal((await (await post('/complete', {}, 'c-1')).json()).data.state, 'completed');
  assert.equal((await driver('/logistics/driver/trips/9999')).status, 404);
});

// Why: v1.25.20 lets an approval name a driver, only on a booking that needs one, an
// active driver who is free then; every booking row carries `driver`. Free drivers
// are a proposed list in the shape of vehicles/free.
test('an approval names a free, active driver only when the booking needs one', async () => {
  server.reset();
  const office = await signIn('office');
  const owner = await signIn('owner');
  const post = (call, path, body, key) => call(path, { method: 'POST', body: JSON.stringify(body), headers: { 'Idempotency-Key': key } });
  const from = new Date(Date.now() + 26 * 3600e3).toISOString(), until = new Date(Date.now() + 29 * 3600e3).toISOString();
  const asked = await post(office, '/fleet/bookings', { starts_at: from, ends_at: until, purpose: 'delivery', reason: 'Samples (demo)', needs_driver: true, vehicle_id: 51 }, 'b-1');
  assert.equal(asked.status, 201);
  const id = (await asked.json()).data.id;
  const free = (await (await owner(`/fleet/drivers/free?from=${from}&until=${until}&booking_id=${id}`)).json()).data;
  assert.deepEqual(free.map(d => d.id), [1, 2], 'inactive drivers are left out');
  assert.deepEqual(Object.keys(free[0]).sort(), ['id', 'name']);
  assert.equal((await post(owner, `/fleet/bookings/7001/approve`, { vehicle_id: 51, driver_id: 1 }, 'a-0')).status, 422, 'self-drive takes no driver');
  assert.equal((await post(owner, `/fleet/bookings/${id}/approve`, { vehicle_id: 51, driver_id: 3 }, 'a-1')).status, 422, 'inactive driver');
  const approved = await (await post(owner, `/fleet/bookings/${id}/approve`, { vehicle_id: 51, driver_id: 1 }, 'a-2')).json();
  assert.deepEqual(approved.data.driver, { id: 1, name: 'Kwame Driver (demo)' });
  const after = (await (await owner(`/fleet/drivers/free?from=${from}&until=${until}`)).json()).data;
  assert.deepEqual(after.map(d => d.id), [2], 'a driver on an overlapping booking is not free');
  const self = (await (await office('/fleet/bookings/7002')).json()).data;
  assert.equal(self.driver, null);
});

// Why: v1.25.21 lets a manager change or clear the driver of a booking that needs one,
// while it is requested or approved; a self-drive booking takes none, and a replay
// with the same key answers the first result.
test('a manager changes and clears the driver of a booking that needs one', async () => {
  server.reset();
  const office = await signIn('office');
  const owner = await signIn('owner');
  const post = (call, path, body, key) => call(path, { method: 'POST', body: JSON.stringify(body), headers: { 'Idempotency-Key': key } });
  const from = new Date(Date.now() + 26 * 3600e3).toISOString(), until = new Date(Date.now() + 29 * 3600e3).toISOString();
  const id = (await (await post(office, '/fleet/bookings', { starts_at: from, ends_at: until, purpose: 'delivery', reason: 'Samples (demo)', needs_driver: true, vehicle_id: 51 }, 'b-1')).json()).data.id;
  assert.ok((await post(owner, `/fleet/bookings/${id}/approve`, { vehicle_id: 51 }, 'a-1')).ok);
  assert.equal((await (await owner(`/fleet/bookings/${id}`)).json()).data.actions.driver, true, 'actions.driver for a manager');
  assert.equal((await (await office(`/fleet/bookings/${id}`)).json()).data.actions.driver, false, 'not for the booker');
  assert.equal((await post(office, `/fleet/bookings/${id}/driver`, { driver_id: 1 }, 'd-0')).status, 422, 'the booker does not decide');
  assert.equal((await post(owner, '/fleet/bookings/7002/driver', { driver_id: 1 }, 'd-1')).status, 422, 'self-drive');
  const set = await (await post(owner, `/fleet/bookings/${id}/driver`, { driver_id: 2 }, 'd-2')).json();
  assert.deepEqual(set.data.driver, { id: 2, name: 'Esi Driver (demo)' });
  assert.equal((await post(owner, `/fleet/bookings/${id}/driver`, { driver_id: 2 }, 'd-2')).status, 200, 'a replay answers the first result');
  const cleared = await (await post(owner, `/fleet/bookings/${id}/driver`, { driver_id: null }, 'd-3')).json();
  assert.equal(cleared.data.driver, null);
});
