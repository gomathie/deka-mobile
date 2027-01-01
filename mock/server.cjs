// Synthetic DEKA server for tests and local trials. Every name and figure is
// made up (Northstar Logistics, Clearbrook Water). It listens on loopback by
// default and is never a real ERP. Shapes follow the lead's contracts in
// docs/agent-chat.md (2026-12-18); "provisional" ones may still change.
//
//   npm run mock                 -> http://127.0.0.1:8787/admin/api/v1
//   MOCK_HOST=0.0.0.0 npm run mock   (to reach it from a phone on the same Wi-Fi)
//   MOCK_DELAY=600 npm run mock      (slow network)
const http = require('node:http');
const crypto = require('node:crypto');

const BASE = '/admin/api/v1';
const PASSWORD = 'example-only';

function today(offsetDays = 0, hour = 9, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}
const day = offsetDays => today(offsetDays).slice(0, 10);

const ALL = {
  owner_home: true, approvals: true, push: false, driver: false,
  accounting: true, payments: true, expenses: true, inventory: true, transfers: true, stock_count: true,
  manufacturing: true, quality_check: true, procedures: true,
  // Fleet booking (lead's contract, 2026-12-22): request, and review everyone's.
  fleet_booking: true, fleet_booking_review: true,
  // Draft sales (plan MA-A4; flag name proposed to the lead).
  sales: true,
};

const USERS = {
  // Kept from the first fixture: a driver with one company.
  driver: {
    user: { id: 1, name: 'Example Driver', email: 'driver@example.test', username: 'driver', language: 'en' },
    companies: [7],
    capabilities: { 7: { owner_home: false, approvals: false, driver: true, push: false } },
  },
  owner: {
    user: { id: 2, name: 'Ama Owusu', email: 'owner@example.test', username: 'owner', language: 'en' },
    companies: [7, 9],
    // The owner may also work the water factory gate (owner, 2026-12-31), as
    // the company 10 administrator can on the real server.
    capabilities: { 7: ALL, 9: { ...ALL, gate_sale: true, gate_loading: true, gate_collections: true, gate_collections_for_others: true, handover: true, invoice_waiting: true, day_close: true, differences: true } },
  },
  office: {
    user: { id: 3, name: 'Kofi Mensah', email: 'office@example.test', username: 'office', language: 'fr' },
    companies: [7, 9],
    capabilities: {
      7: { ...ALL, owner_home: false, approvals: true, quality_check: false, manufacturing: false, fleet_booking_review: false },
      9: { ...ALL, owner_home: true, approvals: false, payments: false },
    },
  },
  operator: {
    user: { id: 4, name: 'Esi Boateng', email: 'operator@example.test', username: 'operator', language: 'en' },
    companies: [9],
    capabilities: { 9: { owner_home: false, approvals: false, push: false, manufacturing: true, procedures: true, inventory: true, stock_count: true } },
  },
  // Water factory gate (plan 13): phones with one duty, and a supervisor who
  // may record money for a guard without a smartphone (D-GF-16).
  loader: {
    user: { id: 5, name: 'Yaw Darko', email: 'loader@example.test', username: 'loader', language: 'en' },
    companies: [9],
    capabilities: { 9: { owner_home: false, approvals: false, push: false, gate_loading: true } },
  },
  guard: {
    user: { id: 6, name: 'Kwesi Appiah', email: 'guard@example.test', username: 'guard', language: 'en' },
    companies: [9],
    capabilities: { 9: { owner_home: false, approvals: false, push: false, gate_collections: true, gate_collections_for_others: false } },
  },
  supervisor: {
    user: { id: 7, name: 'Akosua Mensah', email: 'supervisor@example.test', username: 'supervisor', language: 'en' },
    companies: [9],
    capabilities: { 9: { owner_home: false, approvals: false, push: false, manufacturing: true, procedures: true, gate_loading: true, gate_collections: true, gate_collections_for_others: true, gate_sale: true, invoice_waiting: true, handover: true, day_close: true, differences: true, materials: true, bagger_register: true } },
  },
  cashier: {
    user: { id: 8, name: 'Efua Quaye', email: 'cashier@example.test', username: 'cashier', language: 'en' },
    companies: [9],
    capabilities: { 9: { owner_home: false, approvals: false, push: false, gate_sale: true, invoice_waiting: true, handover: true, gate_collections_for_others: true, materials: true } },
  },
};

// `/me` says only whether someone approves anything (a boolean); which kinds is
// the server's own business, so it lives apart from the capabilities here too.
const APPROVES = { owner: ['vehicle_booking', 'expense', 'purchase_order'], office: ['expense'] };

const COMPANIES = {
  7: { id: 7, name: 'Northstar Logistics', currency: 'GHS', timezone: 'Africa/Accra' },
  9: { id: 9, name: 'Clearbrook Water', currency: 'GHS', timezone: 'Africa/Accra' },
};

const CHECKS = [
  { id: 'seal', label: 'Seal check', kind: 'pass_fail' },
  { id: 'label_date', label: 'Label and date print', kind: 'pass_fail' },
  { id: 'chlorine', label: 'Chlorine residual within range', kind: 'pass_fail' },
];

function seed() {
  const customers = [
    // Fictional numbers in a reserved-looking range; Harbor Supply has none, so Call hides.
    { id: 41, name: 'Oak Street Market', email: 'accounts@oakstreet.example', phone: '+233 30 000 0141', mobile: '+233 20 000 0141', city: 'Accra' },
    { id: 42, name: 'Cedar House', email: 'pay@cedarhouse.example', phone: '+233 30 000 0142', mobile: null, city: 'Kumasi' },
    { id: 43, name: 'Lagoon Traders', email: 'office@lagoon.example', phone: null, mobile: '+233 20 000 0143', city: 'Tema' },
    { id: 44, name: 'Harbor Supply', email: 'ap@harbor.example', phone: null, mobile: null, city: 'Takoradi' },
  ];
  const invoice = (id, partner, total, residual, dueOffset, currency = 'GHS', state = residual === '0.0000' ? 'paid' : residual === total ? 'not_paid' : 'partial') => ({
    id, name: `INV/2026/${String(id).padStart(4, '0')}`, state: 'posted', move_type: 'out_invoice', payment_state: state,
    partner_id: partner.id, invoice_partner_display_name: partner.name,
    invoice_date: day(dueOffset - 30), invoice_date_due: day(dueOffset),
    amount_total: total, amount_residual: residual, currency_id: currency === 'GHS' ? 1 : 2,
    currency: { id: currency === 'GHS' ? 1 : 2, name: currency }, partner: { id: partner.id, name: partner.name },
  });
  const [oak, cedar, lagoon, harbor] = customers;
  // Invoice lines as include=invoiceLines returns them (fields confirmed by the lead, 14:40):
  // a section heading, product lines (one with a percentage discount), a note,
  // and the tax and payment-term lines the server adds, which the app hides.
  const lines = (id, total) => {
    const catalog = [['Packing tape', 18, 'rolls', 501, 0], ['Shipping box, large', 12.5, 'units', 502, 10], ['Delivery and handling', null, 'units', null, 0]];
    let left = Number(total);
    const products = catalog.map(([name, price, uom, product, discount], i) => {
      const last = i === catalog.length - 1;
      const net = last ? 1 : price * (1 - discount / 100);
      const qty = last ? 1 : Math.floor((left / (catalog.length - i)) / net);
      const unit = last ? left : price;
      const amount = last ? left : qty * net;
      left -= amount;
      return { id: id * 10 + i, name, display_type: 'product', quantity: qty.toFixed(2), price_unit: unit.toFixed(4), discount: discount.toFixed(2), price_subtotal: amount.toFixed(4), price_total: amount.toFixed(4), product: product ? { id: product, name } : null, uom: { name: uom } };
    }).filter(line => Number(line.price_total) > 0);
    const other = (n, display_type, name) => ({ id: id * 10 + n, name, display_type, quantity: '0.00', price_unit: '0.0000', discount: '0.00', price_subtotal: '0.0000', price_total: '0.0000', product: null, uom: null });
    return [other(7, 'line_section', 'Goods'), ...products, other(8, 'line_note', 'Delivered to the main gate.'), other(5, 'tax', 'VAT 0%'), other(6, 'payment_term', '')];
  };
  return {
    customers,
    lines,
    journals: [{ id: 1, name: 'Cash', type: 'cash' }, { id: 2, name: 'Bank: Ecobank', type: 'bank' }, { id: 3, name: 'Mobile money', type: 'bank' }, { id: 4, name: 'Customer invoices', type: 'sale' }],
    invoices: [
      invoice(1048, oak, '2450.0000', '2450.0000', 3),
      invoice(1047, cedar, '1280.0000', '0.0000', -2),
      invoice(1046, lagoon, '5300.0000', '2300.0000', -6),
      invoice(1045, harbor, '920.5000', '920.5000', -12),
      invoice(1044, oak, '3100.0000', '0.0000', -20),
      invoice(1043, lagoon, '760.0000', '760.0000', 10),
      // Another currency: the app must show it as it is and never add it to the cedis.
      invoice(1042, harbor, '1150.0000', '1150.0000', 14, 'USD'),
    ],
    // Oldest first, as the server sends them. The second booking has no vehicle
    // chosen yet, so the server offers only `refuse`.
    approvals: [
      { id: 512, type: 'purchase_order', title: 'Packing tape and boxes', requested_by: 'Yaw Darko', requested_at: today(-1, 16, 10), amount: '1960.00', currency: 'GHS', summary: 'PO/2026/0512 to Coastal Packaging, 12 lines.', state: 'waiting', actions: ['approve', 'refuse'] },
      { id: 89, type: 'vehicle_booking', title: 'Van for site visit', requested_by: 'Kwesi Appiah', requested_at: today(-1, 17, 30), summary: 'Tema, one day. No vehicle chosen.', state: 'waiting', starts_at: today(3, 8), ends_at: today(3, 17), actions: ['refuse'] },
      { id: 88, type: 'vehicle_booking', title: 'Van for regional trip', requested_by: 'Efua Boateng', requested_at: today(0, 7, 50), summary: 'Van 02, Tamale deliveries.', state: 'waiting', starts_at: today(2, 7), ends_at: today(4, 18), actions: ['approve', 'refuse'] },
      { id: 301, type: 'expense', title: 'Fuel for delivery van', requested_by: 'Kojo Asante', requested_at: today(0, 8, 25), amount: '480.00', currency: 'GHS', summary: 'Fuel for Van 04, Accra to Kumasi run.', state: 'waiting', actions: ['approve', 'refuse'] },
    ],
    products: [
      { id: 501, name: 'Packing tape', reference: 'PT-100', barcode: '6001234500017', uom: { name: 'rolls' } },
      { id: 502, name: 'Shipping box, large', reference: 'SB-L', barcode: '6001234500024', uom: { name: 'units' } },
      { id: 503, name: 'Pallet wrap', reference: 'PW-50', barcode: '6001234500031', uom: { name: 'rolls' } },
      { id: 504, name: 'Sachet film roll', reference: 'SF-500', barcode: '6001234500048', uom: { name: 'kg' } },
      { id: 505, name: 'Bottle cap, blue', reference: 'BC-28', barcode: '6001234500055', uom: { name: 'units' } },
    ],
    // A box has its own code, and nothing keeps a code unique (BarcodeFilter in DEKA ERP).
    packagings: [
      { product_id: 501, barcode: '6001234500918' },
      { product_id: 501, barcode: '6001234500925' },
      { product_id: 503, barcode: '6001234500925' },
    ],
    locations: { 1: { id: 1, name: 'Stock', full_name: 'Main warehouse/Stock', type: 'internal' }, 2: { id: 2, name: 'Shelf B', full_name: 'Main warehouse/Shelf B', type: 'internal' }, 3: { id: 3, name: 'Stock', full_name: 'Tema depot/Stock', type: 'internal' }, 7: { id: 7, name: 'Inventory Adjustment', full_name: 'Virtual Locations/Inventory Adjustment', type: 'inventory' }, 8: { id: 8, name: 'Suppliers', full_name: 'Partners/Suppliers', type: 'supplier' }, 9: { id: 9, name: 'Customers', full_name: 'Partners/Customers', type: 'customer' } },
    // Nobody counted: null, or 0 after an earlier count was applied (9004). Only
    // `inventory_quantity_set` says whether a 0 is a real count.
    quantities: [
      { id: 9001, product_id: 501, location_id: 1, quantity: 48, reserved_quantity: 6, counted_quantity: null, inventory_quantity_set: false, updated_at: today(0, 8, 42) },
      // Production lists virtual places too, with minus quantities: the app leaves them out.
      { id: 9008, product_id: 501, location_id: 7, quantity: -60, reserved_quantity: 0, counted_quantity: null, inventory_quantity_set: false, updated_at: today(-3, 9, 0) },
      { id: 9002, product_id: 501, location_id: 3, quantity: 12, reserved_quantity: 0, counted_quantity: null, inventory_quantity_set: false, updated_at: today(-1, 17, 5) },
      { id: 9003, product_id: 502, location_id: 1, quantity: 120, reserved_quantity: 20, counted_quantity: null, inventory_quantity_set: false, updated_at: today(0, 8, 42) },
      { id: 9004, product_id: 503, location_id: 2, quantity: 30, reserved_quantity: 0, counted_quantity: 0, inventory_quantity_set: false, updated_at: today(-2, 10, 0) },
      // Two lots in one place: two rows with the same place name.
      { id: 9005, product_id: 504, location_id: 1, lot: { id: 71, name: 'FILM-0071' }, quantity: 190, reserved_quantity: 0, counted_quantity: null, inventory_quantity_set: false, updated_at: today(0, 6, 30) },
      { id: 9007, product_id: 504, location_id: 1, lot: { id: 72, name: 'FILM-0072' }, quantity: 120, reserved_quantity: 0, counted_quantity: null, inventory_quantity_set: false, updated_at: today(0, 6, 30) },
      { id: 9006, product_id: 505, location_id: 1, quantity: 8400, reserved_quantity: 1200, counted_quantity: null, inventory_quantity_set: false, updated_at: today(0, 6, 30) },
    ],
    transfers: {
      receipts: [
        { id: 14, name: 'WH/IN/0014', state: 'assigned', origin: 'PO/2026/0498', scheduled_at: today(0, 11), partner: { id: 60, name: 'Coastal Packaging' }, source_location: { id: 8, name: 'Suppliers' }, destination_location: { id: 1, name: 'Stock', full_name: 'Main warehouse/Stock' },
          moves: [{ id: 1401, product_id: 501, product: { id: 501, name: 'Packing tape' }, product_uom_qty: 24, quantity: 24, uom: { name: 'rolls' } }, { id: 1402, product_id: 502, product: { id: 502, name: 'Shipping box, large' }, product_uom_qty: 60, quantity: 60, uom: { name: 'units' } }] },
      ],
      deliveries: [
        { id: 31, name: 'WH/OUT/0031', state: 'assigned', origin: 'SO/2026/0210', scheduled_at: today(0, 14), partner: { id: 41, name: 'Oak Street Market' }, source_location: { id: 1, name: 'Stock', full_name: 'Main warehouse/Stock' }, destination_location: { id: 9, name: 'Customers' },
          moves: [{ id: 3101, product_id: 503, product: { id: 503, name: 'Pallet wrap' }, product_uom_qty: 10, quantity: 10, uom: { name: 'rolls' } }] },
      ],
      'internal-transfers': [
        { id: 7, name: 'WH/INT/0007', state: 'assigned', origin: null, scheduled_at: today(0, 16), partner: null, source_location: { id: 1, name: 'Stock', full_name: 'Main warehouse/Stock' }, destination_location: { id: 3, name: 'Stock', full_name: 'Tema depot/Stock' },
          moves: [{ id: 701, product_id: 501, product: { id: 501, name: 'Packing tape' }, product_uom_qty: 12, quantity: 12, uom: { name: 'rolls' } }] },
      ],
    },
    // Driver (company 7, plan M3). Made-up customers, places and lorries.
    // Driver trips (lead's contract, v1.25.19): made-up customers. A stop's
    // outcome is its shipment's state, as on the server.
    trips: [
      { id: 3001, name: 'TRP-0001', state: 'dispatched', planned_start_at: today(0, 8), planned_end_at: today(0, 14), actual_start_at: null, actual_end_at: null, vehicle: { id: 41, name: 'Isuzu NQR', registration: 'GT 4410-23' }, last_odometer: 48200, stops: [
        { id: 3101, sequence: 1, type: 'delivery', state: 'pending', contact_name: 'Akos Mensah', contact_phone: '020 000 0001', instructions: 'Back door', planned_arrival_at: today(0, 9), latitude: 5.6401, longitude: -0.1102, shipment: { id: 5101, name: 'SHP-0101', state: 'out_for_delivery', customer: 'Example Mini Mart', destination: 'Spintex Road, near the junction' } },
        { id: 3102, sequence: 2, type: 'delivery', state: 'pending', contact_name: null, contact_phone: null, instructions: null, planned_arrival_at: today(0, 11), latitude: null, longitude: null, shipment: { id: 5102, name: 'SHP-0102', state: 'out_for_delivery', customer: 'Example Chop Bar', destination: 'Teshie, market lane' } },
      ] },
      { id: 3002, name: 'TRP-0002', state: 'dispatched', planned_start_at: today(0, 15), planned_end_at: today(0, 17), actual_start_at: null, actual_end_at: null, vehicle: { id: 41, name: 'Isuzu NQR', registration: 'GT 4410-23' }, last_odometer: 48200, stops: [
        { id: 3103, sequence: 1, type: 'delivery', state: 'pending', contact_name: 'Canteen office', contact_phone: '020 000 0003', instructions: null, planned_arrival_at: today(0, 15, 30), latitude: null, longitude: null, shipment: { id: 5103, name: 'SHP-0103', state: 'out_for_delivery', customer: 'Example School Canteen', destination: 'Nungua, school road' } },
      ] },
    ],
    tripProblems: [],
    fuelEntries: [],
    // Fleet booking (company 7). Made-up cars; Kofi (office) books, Ama (owner) reviews.
    // Fleet drivers for a booking with a driver (lead, v1.25.20): no login needed.
    fleetDrivers: [{ id: 1, name: 'Kwame Driver (demo)', active: true }, { id: 2, name: 'Esi Driver (demo)', active: true }, { id: 3, name: 'Old Driver (demo)', active: false }],
    fleetVehicles: [
      { id: 51, name: 'Toyota Corolla', registration: 'GR 2231-22', type: { id: 1, name: 'Saloon' }, seats: 4, last_odometer: '61200.0' },
      { id: 52, name: 'Toyota Hilux', registration: 'GT 1190-24', type: { id: 2, name: 'Pick-up' }, seats: 2, last_odometer: '38800.0' },
      { id: 53, name: 'Nissan Urvan', registration: 'GN 5521-21', type: { id: 3, name: 'Minibus' }, seats: 14, last_odometer: '120400.0' },
    ],
    bookings: [
      { id: 7001, state: 'requested', starts_at: today(1, 9), ends_at: today(1, 13), purpose: 'client_visit', reason: 'Visit to a client in Tema (demo)', destination: 'Tema', passengers: 2, needs_driver: false, vehicle: null, vehicle_type: { id: 1, name: 'Saloon' }, requester: { id: 3, name: 'Kofi Mensah' }, decided_by: null, decided_at: null, decision_note: null, checked_out_at: null, odometer_out: null, fuel_out: null, checked_in_at: null, odometer_in: null, fuel_in: null, damage_reported: false, return_note: null },
      { id: 7002, state: 'approved', starts_at: today(0, new Date().getHours(), 30), ends_at: today(0, 23, 0), purpose: 'bank', reason: 'Deposit at the bank (demo)', destination: 'Osu', passengers: null, needs_driver: false, vehicle: { id: 52, name: 'Toyota Hilux', registration: 'GT 1190-24' }, vehicle_type: null, requester: { id: 3, name: 'Kofi Mensah' }, decided_by: { id: 2, name: 'Ama Owusu' }, decided_at: today(-1, 16), decision_note: null, checked_out_at: null, odometer_out: null, fuel_out: null, checked_in_at: null, odometer_in: null, fuel_in: null, damage_reported: false, return_note: null },
      { id: 7003, state: 'returned', starts_at: today(-2, 8), ends_at: today(-2, 12), purpose: 'delivery', reason: 'Samples to a customer (demo)', destination: null, passengers: null, needs_driver: false, vehicle: { id: 51, name: 'Toyota Corolla', registration: 'GR 2231-22' }, vehicle_type: null, requester: { id: 3, name: 'Kofi Mensah' }, decided_by: { id: 2, name: 'Ama Owusu' }, decided_at: today(-3, 10), decision_note: null, checked_out_at: today(-2, 8, 5), odometer_out: '61150.0', fuel_out: 80, checked_in_at: today(-2, 11, 50), odometer_in: '61200.0', fuel_in: 60, damage_reported: false, return_note: null },
    ],
    // Water factory gate (company 9). Made-up people, lorries and money.
    gateProducts: [{ id: 601, name: 'Sachet water, 500 ml (bag of 30)', uom: 'bags' }],
    gateJournals: [{ id: 21, name: 'Gate cash box', type: 'cash' }, { id: 22, name: 'Bank (Ecobank)', type: 'bank' }],
    gateSales: [
      { id: 801, customer: { id: 44, name: 'Golden Gate Hotel' }, product: { id: 601, name: 'Sachet water, 500 ml (bag of 30)' }, quantity: '200', remaining: '200', price_unit: '13.00', payment: 'paid' },
      { id: 802, customer: { id: 45, name: 'Adom Mini Mart' }, product: { id: 601, name: 'Sachet water, 500 ml (bag of 30)' }, quantity: '300', remaining: '180', price_unit: '13.00', payment: 'paid' },
      { id: 803, customer: { id: 46, name: 'Sunrise School Canteen' }, product: { id: 601, name: 'Sachet water, 500 ml (bag of 30)' }, quantity: '150', remaining: '150', price_unit: '13.00', payment: 'credit' },
    ],
    gateDrivers: [
      { id: 61, name: 'Kwame Asare', phone: '024 555 0101', customer: null, last_vehicle: 'GR 1187-25', last_seen_at: today(-1, 10) },
      { id: 62, name: 'Yaw Boateng', phone: null, customer: { id: 45, name: 'Adom Mini Mart' }, last_vehicle: 'GR 1102-24', last_seen_at: today(-3, 15) },
      // A driver who buys for himself, linked to his own contact (dekaerp bf9a6e8f7).
      { id: 63, name: 'Kojo Badu', phone: '020 555 0163', customer: { id: 47, name: 'Kojo Badu' }, last_vehicle: 'GT 4410-25', last_seen_at: today(-2, 9) },
    ],
    gateLoads: [
      { id: 901, registration: 'GR 1187-25', gate_driver_id: 61, customer: null, quantity: 100, loaded_at: today(-1, 10, 42), invoice: 'waiting', collection_id: 951, payment_state: 'with_security' },
      { id: 902, registration: 'GR 1102-24', gate_driver_id: 62, customer: { id: 45, name: 'Adom Mini Mart' }, quantity: 60, loaded_at: today(-3, 15, 10), invoice: 'waiting', collection_id: null, payment_state: 'unpaid' },
    ],
    gateStock: 250,
    securityPeople: [{ id: 6, name: 'Kwesi Appiah' }, { id: 71, name: 'Kofi Mensah' }],
    gateCustomers: [{ id: 44, name: 'Golden Gate Hotel', price: '12.00', credit: false }, { id: 45, name: 'Adom Mini Mart', price: '11.50', credit: true }, { id: 46, name: 'Sunrise School Canteen', price: '11.00', credit: true }, { id: 47, name: 'Kojo Badu', price: '13.00', credit: false }],
    walkInPrice: '13.00',
    handovers: [],
    // Lead, 2026-12-21: the rows as GF-9 sends them.
    differences: [
      { id: 1101, kind: 'bags_short', quantity: '12', amount: null, currency: null, state: 'open', date: day(-1), source: 'Morning shift: bag check', person: null, after_closing: false, decided_by: null, decided_at: null, reason: null, charged_to: null },
      { id: 1102, kind: 'money_short', quantity: null, amount: '50.00', currency_id: 1, state: 'open', date: day(-1), source: 'Handover', person: { id: 6, name: 'Kwesi Appiah' }, after_closing: false, decided_by: null, decided_at: null, reason: null, charged_to: null },
      { id: 1103, kind: 'water_over', quantity: '4', amount: null, currency: null, state: 'open', date: day(-2), source: 'Day close: floor count', person: null, after_closing: false, decided_by: null, decided_at: null, reason: null, charged_to: null },
      { id: 1104, kind: 'money_short', quantity: null, amount: '20.00', currency_id: 1, state: 'charged', date: day(-3), source: 'Handover', person: { id: 72, name: 'Esi Owusu' }, after_closing: false, decided_by: { id: 5, name: 'Yaw Darko' }, decided_at: today(-2, 9, 30), reason: 'Count short at handover.', charged_to: { id: 72, name: 'Esi Owusu' } },
    ],
    differencePeople: [{ id: 5, name: 'Yaw Darko' }, { id: 6, name: 'Kwesi Appiah' }, { id: 72, name: 'Esi Owusu' }],
    factoryDay: { date: day(0), state: 'open', opening: 180, produced: 0, truck_loads: null, floor_count: null },
    // Gate mode shifts (plan 13 §6.1 to §6.3). Morning is submitted, so its bag return can be tried.
    factoryShifts: [
      { id: 301, name: 'morning', date: day(0), state: 'submitted', waste: 15,
        issues: [{ id: 401, operator: { id: 5, name: 'Yaw Darko' }, film_lot_ids: [501, 502], outer_bags: 700, issued_at: today(0, 6, 10) }],
        lines: [{ bagger: { id: 81, name: 'Abena Mensah' }, assigned: 340, unused: 20, exchanges: 3 }, { bagger: { id: 82, name: 'Kojo Antwi' }, assigned: 340, unused: 20, exchanges: null }],
        bag_check: null },
    ],
    filmLots: [{ id: 501, lot: 'FILM-0071', kg: '24.5' }, { id: 502, lot: 'FILM-0072', kg: '25.0' }, { id: 503, lot: 'FILM-0073', kg: '24.8' }],
    baggers: [{ id: 81, name: 'Abena Mensah' }, { id: 82, name: 'Kojo Antwi' }, { id: 83, name: 'Ama Boateng' }],
    shiftOperators: [{ id: 5, name: 'Yaw Darko' }, { id: 7, name: 'Akosua Mensah' }],
    collections: [
      { id: 951, user: 6, amount: '1200.00', currency: 'GHS', method: 'cash', reference: null, collected_by_name: null, source: 'own_phone', collected_at: today(0, 10, 40), state: 'held', gate_load_id: 901 },
      { id: 952, user: 6, amount: '300.00', currency: 'GHS', method: 'mobile_money', reference: 'MM-4471', collected_by_name: null, source: 'own_phone', collected_at: today(-1, 12, 15), state: 'held' },
      { id: 953, user: 6, amount: '600.00', currency: 'GHS', method: 'cash', reference: null, collected_by_name: null, source: 'own_phone', collected_at: today(-1, 8, 5), state: 'handed_over' },
    ],
    orders: [
      { id: 102, reference: 'MO/2026/0102', product: { id: 602, name: 'Bottled water, 750 ml (pack of 12)' }, quantity: 300, quantity_done: 180, uom: 'packs', state: 'progress', scheduled_at: today(-1, 14) },
      { id: 104, reference: 'MO/2026/0104', product: { id: 601, name: 'Sachet water, 500 ml (bag of 30)' }, quantity: 1200, quantity_done: 540, uom: 'bags', state: 'progress', scheduled_at: today(0, 6) },
      { id: 105, reference: 'MO/2026/0105', product: { id: 602, name: 'Bottled water, 750 ml (pack of 12)' }, quantity: 400, quantity_done: 0, uom: 'packs', state: 'confirmed', scheduled_at: today(0, 14) },
      { id: 103, reference: 'MO/2026/0103', product: { id: 601, name: 'Sachet water, 500 ml (bag of 30)' }, quantity: 1000, quantity_done: 1000, uom: 'bags', state: 'done', scheduled_at: today(0, 0, 30) },
    ],
    // What a shift can make. Film comes in lots, so the server asks which one.
    shiftProducts: [
      { id: 601, name: 'Sachet water, 500 ml (bag of 30)', uom: 'bags', components: [
        { product_id: 504, name: 'Sachet film roll', uom: 'kg', needs_lot: true, lots: [{ id: 71, name: 'FILM-0071' }, { id: 72, name: 'FILM-0072' }] },
        { product_id: 506, name: 'Outer bag', uom: 'units', needs_lot: false, lots: [] }] },
      { id: 602, name: 'Bottled water, 750 ml (pack of 12)', uom: 'packs', components: [
        { product_id: 505, name: 'Bottle cap, blue', uom: 'units', needs_lot: false, lots: [] }] },
    ],
    // `held` is the server's word for waiting. Check ids are strings and every
    // check is pass or fail (lead, 2026-12-19 10:58).
    batches: {
      204: { lot: { id: 204, name: 'LOT-204', product: 'Sachet water, 500 ml (bag of 30)' }, quality_state: 'held', reason: null, produced_at: today(-1, 14), checks: CHECKS },
      205: { lot: { id: 205, name: 'LOT-205', product: 'Bottled water, 750 ml (pack of 12)' }, quality_state: 'held', reason: 'Seal leaks on two packs', produced_at: today(0, 6),
        checks: [{ id: 'cap_torque', label: 'Cap torque', kind: 'pass_fail' }, { id: 'ph', label: 'pH within range', kind: 'pass_fail' }] },
    },
    procedures: [
      { id: 1, title: 'Receiving a delivery', folder: 'Warehouse', version: 3, published_at: '2026-12-12T09:00:00+00:00',
        body_html: '<h2>Before you start</h2><p>Have the delivery note and a pen ready.</p><ol><li><strong>Check the delivery.</strong> Compare the driver\'s note with the purchase order.</li><li><strong>Count the items.</strong> Count every line; write down any damage.</li><li><strong>Validate the receipt</strong> in DEKA, on the phone or the web.</li></ol>',
        attachments: [{ name: 'Receiving checklist.pdf', size: 84211, url: 'https://files.example.test/receiving.pdf' }] },
      { id: 2, title: 'Recording an expense', folder: 'Office', version: 2, published_at: '2026-11-28T09:00:00+00:00',
        body_html: '<ol><li>Take a clear photo of the receipt.</li><li>Choose the account it was paid from.</li><li>Save. The receipt stays with the expense.</li></ol>', attachments: [] },
      { id: 3, title: 'Sachet line start-up', folder: 'Factory', version: 5, published_at: '2026-12-01T09:00:00+00:00',
        body_html: '<ol><li>Flush the filler for two minutes.</li><li>Check the film roll and the date printer.</li><li>Run ten test sachets and check the seals.</li></ol>', attachments: [] },
    ],
  };
}

/** A one-page PDF with one line of text: enough for the phone's viewer and share sheet. */
function minimalPdf(text) {
  const line = String(text).replace(/[()\\]/g, '');
  const stream = `BT /F1 14 Tf 56 780 Td (${line}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let out = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const at = Buffer.byteLength(out);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

function createMockServer(options = {}) {
  const delay = options.delay ?? 0;
  let data = seed();
  const tokens = new Map(); // token -> username
  const idempotent = new Map(); // company:user:key -> {hash, status, body}
  const shifts = new Map(); // submission_key -> {hash, shift}
  const devices = new Map();
  let nextId = 1000;

  const server = http.createServer(async (req, res) => {
    if (delay) await new Promise(done => setTimeout(done, delay));
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(body === undefined ? '' : JSON.stringify(body));
    };
    const url = new URL(req.url, 'http://mock.local');
    if (!url.pathname.startsWith(BASE)) return send(404, { message: 'Not found.' });
    const path = url.pathname.slice(BASE.length);
    const q = name => url.searchParams.get(name);
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const multipart = (req.headers['content-type'] || '').startsWith('multipart/form-data');
    let body = {};
    if (raw && !multipart) {
      try { body = JSON.parse(raw); } catch { return send(400, { message: 'Invalid request.' }); }
    }
    // A multipart body's text fields (check-out and check-in send photos with them); files are counted, not kept.
    if (raw && multipart) {
      const boundary = (req.headers['content-type'].match(/boundary=(.+)$/) || [])[1];
      for (const part of boundary ? raw.split('--' + boundary) : []) {
        const name = (part.match(/name="([^"]+)"/) || [])[1];
        if (!name) continue;
        if (/filename=/.test(part)) { body.files = (body.files || 0) + 1; continue; }
        body[name] = part.split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, '');
      }
    }
    const invalid = (field, message) => send(422, { message, errors: { [field]: [message] } });

    if (req.method === 'POST' && path === '/login') {
      const name = body.login ?? body.email;
      const user = Object.keys(USERS).find(key => key === name || USERS[key].user.email === name);
      if (!user || body.password !== PASSWORD) return invalid('login', 'The provided credentials are incorrect.');
      const token = name === 'driver' ? 'synthetic-test-token' : 'synthetic-' + crypto.randomUUID();
      tokens.set(token, user);
      const { id, name: fullName, email } = USERS[user].user;
      return send(200, { token, token_type: 'Bearer', user: { id, name: fullName, email } });
    }

    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    const username = tokens.get(token);
    if (!username) return send(401, { message: 'Unauthenticated.' });
    const account = USERS[username];

    // Company discovery is intentionally possible before a company is selected.
    if (req.method === 'GET' && path === '/me') {
      return send(200, {
        user: account.user,
        companies: account.companies.map(id => COMPANIES[id]),
        default_company_id: account.companies[0],
        capabilities: account.capabilities,
      });
    }

    const company = Number(req.headers['x-company-id']);
    if (!account.companies.includes(company)) return send(403, { message: 'Company access denied.' });
    const can = account.capabilities[company] || {};
    const approves = can.approvals ? APPROVES[username] || [] : [];

    if (req.method === 'POST' && path === '/logout') {
      tokens.delete(token);
      return send(200, { message: 'Logout successful.' });
    }

    // Same key and same body: the first answer again. Same key, other body: 409.
    const key = req.headers['idempotency-key'];
    const replay = (compute) => {
      if (!key) return compute();
      const id = `${company}:${account.user.id}:${key}`;
      const hash = crypto.createHash('sha256').update(req.method + path + raw).digest('hex');
      const seen = idempotent.get(id);
      if (seen) return seen.hash === hash ? send(seen.status, seen.body) : send(409, { message: 'This key was already used for a different request.' });
      const original = send;
      let status, out;
      const capture = (s, b) => { status = s; out = b; };
      const result = compute(capture);
      if (status !== undefined) {
        if (status < 300) idempotent.set(id, { hash, status, body: out });
        return original(status, out);
      }
      return result;
    };
    const page = (rows) => {
      const perPage = 15; // the server's own default
      const current = Math.max(1, Number(q('page') || 1));
      const last = Math.max(1, Math.ceil(rows.length / perPage));
      return { data: rows.slice((current - 1) * perPage, current * perPage), links: { next: current < last ? `?page=${current + 1}` : null }, meta: { current_page: current, last_page: last, per_page: perPage, total: rows.length } };
    };
    const forbid = () => send(403, { message: 'This action is unauthorized.' });
    let m;

    // ---- Push devices -----------------------------------------------------
    if (req.method === 'POST' && path === '/me/devices') {
      if (!body.token || !['android', 'ios'].includes(body.platform)) return invalid('token', 'The token field is required.');
      const id = nextId++;
      devices.set(id, { ...body, user: account.user.id, company });
      return send(201, { data: { id } });
    }
    if (req.method === 'DELETE' && (m = path.match(/^\/me\/devices\/(\d+)$/))) {
      devices.delete(Number(m[1]));
      return send(204);
    }

    // ---- Owner home -------------------------------------------------------
    if (req.method === 'GET' && path === '/dashboard/today') {
      if (!can.owner_home) return forbid();
      // The owner's dashboard (owner, 2026-12-26; names proposed to the lead):
      // each block only for someone who may see that part of the business.
      return send(200, { data: {
        currency: 'GHS', as_of: new Date().toISOString(), sales: '24800.00', cash_in: '8200.00', cash_out: '3100.00', owed_to_you: '16450.00',
        yesterday: { sales: '21300.00', cash_in: '7600.00', cash_out: '2900.00' },
        ...(can.manufacturing || can.quality_check ? { factory: { produced: { today: '1240', yesterday: '1180' }, uom: 'Bag', stock: '3460', held_batches: 1 } } : {}),
        ...(can.gate_sale || can.gate_loading ? { gate: { sales: { today: '5600.00', yesterday: '4900.00' }, loads: { today: 14, yesterday: 11 }, waiting_invoice: 2, money_held: '1200.00' } } : {}),
        ...(can.driver || can.fleet_booking_review ? { trips: { on_road: 2, delivered: { today: 9, yesterday: 12 }, failed: { today: 1, yesterday: 0 }, vehicles_out: 3 } } : {}),
      } });
    }
    if (req.method === 'GET' && path === '/attention') {
      if (!can.owner_home) return forbid();
      const waiting = type => data.approvals.filter(a => a.type === type && approves.includes(type)).length;
      // `type` is `approvals` for decisions waiting, otherwise it repeats `id`.
      // The last id is one this app does not know, as a newer server may send.
      const items = [
        { id: 'purchase_orders_to_approve', type: 'approvals', label: 'Purchase orders to approve', count: waiting('purchase_order') },
        { id: 'vehicle_bookings_waiting', type: 'approvals', label: 'Vehicle bookings waiting', count: waiting('vehicle_booking') },
        ...(can.accounting ? [{ id: 'overdue_invoices', label: 'Invoices overdue', count: data.invoices.filter(i => i.payment_state !== 'paid' && i.invoice_date_due < day(0)).length }] : []),
        ...(can.transfers ? [{ id: 'transfers_ready', label: 'Transfers ready', count: Object.values(data.transfers).flat().filter(t => t.state === 'assigned').length }] : []),
        ...(can.accounting ? [{ id: 'bank_lines_to_match', label: 'Bank lines to match', count: 4 }] : []),
      ];
      return send(200, { data: items.filter(item => item.count > 0).map(item => ({ type: item.id, ...item })) });
    }
    if (req.method === 'GET' && path === '/approvals') {
      return send(200, { data: data.approvals.filter(a => approves.includes(a.type)) });
    }
    if (req.method === 'POST' && (m = path.match(/^\/approvals\/(vehicle_booking|expense|purchase_order)\/(\d+)\/decision$/))) {
      return replay((capture = send) => {
        if (!approves.includes(m[1])) return capture(403, { message: 'This action is unauthorized.' });
        const item = data.approvals.find(a => a.type === m[1] && a.id === Number(m[2]));
        if (!item) return capture(404, { message: 'Not found.' });
        if (!['approve', 'refuse'].includes(body.decision)) return capture(422, { message: 'Choose approve or refuse.', errors: { decision: ['Choose approve or refuse.'] } });
        if (body.decision === 'refuse' && !body.reason) return capture(422, { message: 'A reason is required to refuse.', errors: { reason: ['A reason is required to refuse.'] } });
        data.approvals = data.approvals.filter(a => a !== item);
        return capture(200, { data: { ...item, state: body.decision === 'approve' ? 'approved' : 'refused', actions: [] } });
      });
    }

    // ---- Accounting -------------------------------------------------------
    if (req.method === 'GET' && path === '/accounts/invoices') {
      if (!can.accounting) return forbid();
      const name = (q('filter[search]') || '').toLowerCase();
      const partner = q('filter[partner_id]');
      // Compared exactly, as on the server; several states are written with commas.
      const paymentStates = (q('filter[payment_state]') || '').split(',').filter(Boolean);
      return send(200, page(data.invoices.filter(i =>
        (!name || i.name.toLowerCase().includes(name) || i.invoice_partner_display_name.toLowerCase().includes(name))
        && (!partner || i.partner_id === Number(partner))
        && (!paymentStates.length || paymentStates.includes(i.payment_state)))));
    }
    if (req.method === 'GET' && (m = path.match(/^\/accounts\/invoices\/(\d+)$/))) {
      if (!can.accounting) return forbid();
      const invoice = data.invoices.find(i => i.id === Number(m[1]));
      if (!invoice) return send(404, { message: 'Not found.' });
      const withLines = (q('include') || '').split(',').some(part => part.startsWith('invoiceLines'));
      return send(200, { data: withLines ? { ...invoice, invoice_lines: data.lines(invoice.id, invoice.amount_total) } : invoice });
    }
    // The second batch adds this route (lead, 13:10). Any small PDF will do here.
    if (req.method === 'GET' && (m = path.match(/^\/accounts\/invoices\/(\d+)\/pdf$/))) {
      if (!can.accounting) return forbid();
      const invoice = data.invoices.find(i => i.id === Number(m[1]));
      if (!invoice) return send(404, { message: 'Not found.' });
      const pdf = minimalPdf(`${invoice.name}  ${invoice.invoice_partner_display_name}  ${invoice.amount_total}`);
      res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Length': pdf.length });
      return res.end(pdf);
    }
    // Second batch (lead, 14:40): where this person may receive a payment for
    // this invoice, their last-used way first. Replaces accounts/journals,
    // which needs the journal configuration permission.
    if (req.method === 'GET' && (m = path.match(/^\/accounts\/invoices\/(\d+)\/payment-options$/))) {
      if (!can.payments) return forbid();
      const invoice = data.invoices.find(i => i.id === Number(m[1]));
      if (!invoice) return send(404, { message: 'Not found.' });
      const allowed = data.journals.filter(j => ['cash', 'bank'].includes(j.type)).map(({ id, name, type }) => ({ id, name, type }));
      return send(200, { data: { journals: allowed, default_journal_id: data.lastJournal ?? allowed[0].id, amount_due: invoice.amount_residual, currency: invoice.currency.name } });
    }
    if (req.method === 'GET' && path === '/accounts/journals') {
      if (!can.payments && !can.accounting) return forbid();
      const types = (q('filter[type]') || '').split(',').filter(Boolean);
      return send(200, page(data.journals.filter(j => !types.length || types.includes(j.type)).map(({ id, name, type }) => ({ id, name, type }))));
    }
    if (req.method === 'POST' && (m = path.match(/^\/accounts\/invoices\/(\d+)\/pay$/))) {
      return replay((capture = send) => {
        if (!can.payments) return capture(403, { message: 'This action is unauthorized.' });
        const invoice = data.invoices.find(i => i.id === Number(m[1]));
        if (!invoice) return capture(404, { message: 'Not found.' });
        const amount = Number(body.amount);
        const due = Number(invoice.amount_residual);
        if (!(amount > 0)) return capture(422, { message: 'Enter the amount received.', errors: { amount: ['Enter the amount received.'] } });
        if (body.journal_id !== undefined && !data.journals.some(j => j.id === body.journal_id && ['cash', 'bank'].includes(j.type))) return capture(422, { message: 'Choose where the money was paid into.', errors: { journal_id: ['Choose where the money was paid into.'] } });
        // More than is due is accepted: the rest stays as the customer's credit, as on the web.
        const left = Math.max(0, due - amount).toFixed(4);
        invoice.amount_residual = left;
        invoice.payment_state = Number(left) === 0 ? 'paid' : 'partial';
        if (body.journal_id !== undefined) data.lastJournal = body.journal_id;
        return capture(200, { data: invoice });
      });
    }
    if (req.method === 'GET' && path === '/accounts/customers') {
      if (!can.accounting) return forbid();
      const name = (q('filter[name]') || '').toLowerCase();
      return send(200, page(data.customers.filter(c => !name || c.name.toLowerCase().includes(name))));
    }
    if (req.method === 'GET' && (m = path.match(/^\/accounts\/customers\/(\d+)(\/balance)?$/))) {
      if (!can.accounting) return forbid();
      const customer = data.customers.find(c => c.id === Number(m[1]));
      if (!customer) return send(404, { message: 'Not found.' });
      if (!m[2]) return send(200, { data: customer });
      const open = data.invoices.filter(i => i.partner_id === customer.id && i.payment_state !== 'paid');
      const sum = rows => rows.reduce((total, i) => total + Number(i.amount_residual), 0).toFixed(2);
      const overdue = open.filter(i => i.invoice_date_due < day(0));
      return send(200, { data: { customer_id: customer.id, currency: 'GHS', total_due: sum(open), overdue: sum(overdue), oldest_due_date: open.map(i => i.invoice_date_due).sort()[0] ?? null } });
    }
    if (req.method === 'GET' && path === '/invoices/expenses/form-options') {
      if (!can.expenses) return forbid();
      return send(200, { data: {
        journals: [{ id: 1, name: 'Cash' }, { id: 2, name: 'Bank: Ecobank' }, { id: 3, name: 'Mobile money' }],
        accounts: [{ id: 610, code: '6100', name: 'Fuel' }, { id: 620, code: '6200', name: 'Office supplies' }, { id: 630, code: '6300', name: 'Repairs and maintenance' }, { id: 640, code: '6400', name: 'Meals and travel' }],
        taxes: [{ id: 1, name: 'VAT 15%' }, { id: 2, name: 'No tax' }],
        currencies: [{ id: 1, name: 'GHS' }],
        defaults: { currency_id: 1, journal_id: 1 },
      } });
    }
    if (req.method === 'POST' && path === '/invoices/expenses') {
      return replay((capture = send) => {
        if (!can.expenses) return capture(403, { message: 'This action is unauthorized.' });
        if (!multipart) return capture(422, { message: 'A receipt is required.', errors: { receipt: ['A receipt is required.'] } });
        if (!/name="receipt"/.test(raw)) return capture(422, { message: 'A receipt is required.', errors: { receipt: ['A receipt is required.'] } });
        return capture(201, { data: { id: nextId++ } });
      });
    }

    // ---- Inventory --------------------------------------------------------
    const withQuantityRelations = row => ({ ...row, available_quantity: row.quantity - row.reserved_quantity, product: data.products.find(p => p.id === row.product_id) || null, location: data.locations[row.location_id] || null, lot: row.lot || null });
    if (req.method === 'GET' && path === '/inventories/products') {
      if (!can.inventory) return forbid();
      const text = (q('filter[search]') || '').toLowerCase();
      const code = q('filter[barcode]');
      return send(200, page(data.products.filter(p => (!code || p.barcode === code || data.packagings.some(box => box.barcode === code && box.product_id === p.id))
        && (!text || [p.name, p.reference, p.barcode].some(value => (value || '').toLowerCase().includes(text))))));
    }
    if (req.method === 'GET' && (m = path.match(/^\/inventories\/products\/(\d+)$/))) {
      if (!can.inventory) return forbid();
      const product = data.products.find(p => p.id === Number(m[1]));
      return product ? send(200, { data: product }) : send(404, { message: 'Not found.' });
    }
    if (req.method === 'GET' && path === '/inventories/quantities') {
      if (!can.inventory) return forbid();
      const product = q('filter[product_id]');
      return send(200, page(data.quantities.filter(row => !product || row.product_id === Number(product)).map(withQuantityRelations)));
    }
    if (req.method === 'PATCH' && (m = path.match(/^\/inventories\/quantities\/(\d+)$/))) {
      return replay((capture = send) => {
        if (!can.stock_count) return capture(403, { message: 'This action is unauthorized.' });
        const row = data.quantities.find(r => r.id === Number(m[1]));
        if (!row) return capture(404, { message: 'Not found.' });
        const counted = Number(body.counted_quantity);
        if (!Number.isFinite(counted) || counted < 0) return capture(422, { message: 'Enter the quantity you counted.', errors: { counted_quantity: ['Enter the quantity you counted.'] } });
        if (counted > 99999) return capture(422, { message: 'This count needs review. Contact your team.', errors: { counted_quantity: ['This count needs review. Contact your team.'] } });
        Object.assign(row, { counted_quantity: counted, inventory_quantity_set: true, updated_at: new Date().toISOString() });
        return capture(200, { data: withQuantityRelations(row) });
      });
    }
    if ((m = path.match(/^\/inventories\/(receipts|deliveries|internal-transfers)(?:\/(\d+))?(\/validate)?$/))) {
      if (!can.transfers) return forbid();
      const list = data.transfers[m[1]];
      if (req.method === 'GET' && !m[2]) {
        const state = q('filter[state]');
        return send(200, page(list.filter(t => !state || t.state === state).map(({ moves, ...rest }) => rest)));
      }
      const transfer = list.find(t => t.id === Number(m[2]));
      if (!transfer) return send(404, { message: 'Not found.' });
      if (req.method === 'GET' && !m[3]) return send(200, { data: transfer });
      if (req.method === 'POST' && m[3]) {
        return replay((capture = send) => {
          if (transfer.state !== 'assigned') return capture(422, { message: 'This transfer is not ready to validate.', errors: { state: ['This transfer is not ready to validate.'] } });
          transfer.state = 'done';
          return capture(200, { data: transfer });
        });
      }
    }

    // ---- Water factory gate (plan 13 §8a; stand-in until GF-11) ------------
    const plain = text => String(text || '').toLowerCase().replace(/\s+/g, '');
    const tidyReg = text => String(text || '').toUpperCase().replace(/\s+/g, ' ').trim();
    const gateTime = (value, field) => {
      const at = Date.parse(value || '');
      if (!Number.isFinite(at)) return `The ${field} field is required.`;
      if (at > Date.now() + 5 * 60 * 1000) return 'This time is in the future. Check the phone\'s clock.';
      if (at < Date.now() - 72 * 3600 * 1000) return 'This is more than 72 hours old. Ask the office to enter it on the web.';
      return null;
    };
    // A driver by id, or a new one by name; a name that matches one driver reuses him (lead, 2026-12-21).
    const gateDriver = () => {
      if (body.gate_driver_id) return data.gateDrivers.find(d => d.id === body.gate_driver_id) || 'missing';
      const name = String(body.driver?.name || '').trim();
      if (!name) return null;
      const same = data.gateDrivers.filter(d => plain(d.name) === plain(name));
      if (same.length === 1) return same[0];
      const made = { id: 60 + data.gateDrivers.length + 10, name, phone: body.driver.phone || null, customer: null, last_vehicle: null, last_seen_at: null };
      data.gateDrivers.push(made);
      return made;
    };
    const gateLoad = (capture, { customer, quantity, invoice = 'made' }) => {
      const problem = gateTime(body.loaded_at, 'loaded at');
      if (problem) return capture(422, { message: problem, errors: { loaded_at: [problem] } });
      if (!body.registration) return capture(422, { message: 'Type the vehicle number.', errors: { registration: ['Type the vehicle number.'] } });
      const driver = gateDriver();
      if (driver === 'missing') return capture(422, { message: 'This driver is not in DEKA.', errors: { gate_driver_id: ['This driver is not in DEKA.'] } });
      const registration = tidyReg(body.registration);
      if (driver) Object.assign(driver, { last_vehicle: registration, last_seen_at: body.loaded_at, customer: driver.customer || customer });
      const load = { id: 900 + data.gateLoads.length + 1, registration, gate_driver_id: driver ? driver.id : null, customer, quantity, loaded_at: body.loaded_at, invoice, collection_id: null, payment_state: 'unpaid' };
      data.gateLoads.push(load);
      data.gateStock -= quantity;
      // Short stock takes the newest batch below zero and warns; it does not refuse (D-GF-14).
      const warnings = data.gateStock < 0 ? [`Stock went below zero (${data.gateStock} bags). Record the shift's production soon.`] : [];
      return capture(201, { data: load, warnings });
    };
    if (path.startsWith('/water-factory/gate/')) {
      const sub = path.slice('/water-factory/gate'.length);
      const loads = can.gate_loading, money = can.gate_collections;
      if (req.method === 'GET' && sub === '/form-options') return loads || can.gate_sale || can.handover || can.invoice_waiting ? send(200, { data: { products: data.gateProducts, journals: data.gateJournals } }) : forbid();
      if (req.method === 'GET' && sub === '/sales') {
        if (!loads) return forbid();
        const rows = q('filter[to_load]') ? data.gateSales.filter(x => Number(x.remaining) > 0) : data.gateSales;
        return send(200, page(rows));
      }
      if (req.method === 'GET' && sub === '/drivers') {
        // Opens for the sell or the load right (lead, dekaerp 28a15d5ae).
        if (!loads && !can.gate_sale) return forbid();
        // filter[customer_id]: only that buyer's drivers; the term then
        // narrows and may be empty.
        const buyer = Number(q('filter[customer_id]')) || null;
        const term = plain(q('filter[search]'));
        if (!buyer && term.length < 3) return invalid('filter.search', 'Type at least 3 characters.');
        const rows = data.gateDrivers.filter(d => !buyer || d.customer?.id === buyer)
          .filter(d => !term || [d.name, d.phone, d.last_vehicle].some(v => plain(v).includes(term)))
          .sort((a, b) => String(b.last_seen_at).localeCompare(String(a.last_seen_at)));
        return send(200, { data: rows.slice(0, 10) });
      }
      if (req.method === 'POST' && (m = sub.match(/^\/sales\/(\d+)\/loads$/))) {
        return replay((capture = send) => {
          if (!loads) return capture(403, { message: 'This action is unauthorized.' });
          const sale = data.gateSales.find(x => x.id === Number(m[1]));
          if (!sale) return capture(404, { message: 'Not found.' });
          const quantity = Number(body.quantity);
          if (!(quantity > 0)) return capture(422, { message: 'Type the number of bags.', errors: { quantity: ['Type the number of bags.'] } });
          if (quantity > Number(sale.remaining)) {
            const left = sale.remaining;
            return capture(422, { message: `Only ${left} bags are left on this sale. Ask the office to add to the sale first.`, errors: { quantity: [`Only ${left} bags are left on this sale.`] } });
          }
          const result = gateLoad(capture, { customer: sale.customer, quantity });
          sale.remaining = String(Number(sale.remaining) - quantity);
          return result;
        });
      }
      if (req.method === 'POST' && sub === '/loads') {
        return replay((capture = send) => {
          if (!loads) return capture(403, { message: 'This action is unauthorized.' });
          const quantity = Number(body.quantity);
          if (!data.gateProducts.some(x => x.id === body.product_id)) return capture(422, { message: 'Choose the product.', errors: { product_id: ['Choose the product.'] } });
          if (!(quantity > 0)) return capture(422, { message: 'Type the number of bags.', errors: { quantity: ['Type the number of bags.'] } });
          const customer = body.customer_id ? { id: body.customer_id, name: (data.gateSales.find(x => x.customer?.id === body.customer_id) || {}).customer?.name || 'Customer' } : null;
          return gateLoad(capture, { customer, quantity, invoice: 'waiting' });
        });
      }
      const sells = can.gate_sale;
      if (req.method === 'GET' && sub === '/customers') {
        if (!sells) return forbid();
        const term = plain(q('filter[search]'));
        if (term.length < 3) return invalid('filter.search', 'Type at least 3 characters.');
        return send(200, { data: data.gateCustomers.filter(c => plain(c.name).includes(term)).slice(0, 10).map(c => ({ id: c.id, name: c.name })) });
      }
      const priceOf = id => { const c = data.gateCustomers.find(x => x.id === Number(id)); return c ? { price: c.price, credit: c.credit } : { price: data.walkInPrice, credit: false }; };
      if (req.method === 'GET' && sub === '/quote') {
        if (!sells) return forbid();
        const quantity = Number(q('quantity'));
        if (!data.gateProducts.some(x => x.id === Number(q('product_id'))) || !(quantity > 0)) return invalid('quantity', 'Choose the product and the bags.');
        const { price, credit } = priceOf(q('customer_id'));
        return send(200, { data: { price_unit: price, total: (Number(price) * quantity).toFixed(2), may_be_on_credit: credit } });
      }
      // Route B, later (GF-6): loads made without invoice wait for the office.
      const invoices = sells || can.invoice_waiting;
      if (req.method === 'GET' && sub === '/loads' && q('filter[invoice]') === 'waiting') {
        if (!invoices && !loads) return forbid();
        const rows = data.gateLoads.filter(l => l.invoice === 'waiting').sort((a, b) => a.loaded_at.localeCompare(b.loaded_at) || a.id - b.id).map(l => {
          return { id: l.id, registration: l.registration, driver_name: data.gateDrivers.find(d => d.id === l.gate_driver_id)?.name || null, customer: l.customer, product: data.gateProducts[0], quantity: String(l.quantity), loaded_at: l.loaded_at, payment_state: l.payment_state, gate_driver_id: l.gate_driver_id };
        });
        return send(200, page(rows));
      }
      if (req.method === 'POST' && (m = sub.match(/^\/loads\/(\d+)\/invoice$/))) {
        return replay((capture = send) => {
          if (!invoices) return capture(403, { message: 'This action is unauthorized.' });
          const load = data.gateLoads.find(l => l.id === Number(m[1]));
          if (!load) return capture(404, { message: 'Not found.' });
          // A second call returns the load as it is (lead, v1.25.6).
          if (load.invoice !== 'waiting') return capture(200, { data: { id: load.id, invoice: load.invoiceRecord || null, payment: load.payment || 'paid' }, warnings: [] });
          // Lead, §8a: journal_id or on_credit, or neither when security holds money for the load.
          const { credit } = priceOf(load.customer?.id);
          const security = load.payment_state === 'with_security';
          if (body.on_credit && !credit) return capture(422, { message: 'This customer is not on the credit list. Take the money first.', errors: { on_credit: ['Not on the credit list.'] } });
          if (!security && !body.on_credit && !data.gateJournals.some(j => j.id === body.journal_id)) return capture(422, { message: 'Choose where the cash goes.', errors: { journal_id: ['Choose where the cash goes.'] } });
          const invoice = { id: 3600 + load.id, name: `INV-26${String(load.id).padStart(4, '0')}` };
          Object.assign(load, { invoice: 'made', invoiceRecord: invoice, payment: body.on_credit ? 'credit' : 'paid', payment_state: body.on_credit ? 'on_credit' : security ? 'with_security' : 'paid' });
          return capture(201, { data: { id: load.id, invoice, payment: load.payment }, warnings: [] });
        });
      }
      if (req.method === 'POST' && sub === '/sales') {
        return replay((capture = send) => {
          if (!sells) return capture(403, { message: 'This action is unauthorized.' });
          const quantity = Number(body.quantity);
          if (!data.gateProducts.some(x => x.id === body.product_id)) return capture(422, { message: 'Choose the product.', errors: { product_id: ['Choose the product.'] } });
          if (!(quantity > 0)) return capture(422, { message: 'Type the number of bags.', errors: { quantity: ['Type the number of bags.'] } });
          const { credit } = priceOf(body.customer_id);
          if (body.payment === 'credit' && !credit) return capture(422, { message: 'This customer is not on the credit list. Take the money first.', errors: { payment: ['Not on the credit list.'] } });
          // Lead, §8a: cash into a journal, or credit; mobile money goes through gate money.
          if (body.payment !== 'credit' && (body.payment !== 'cash' || !data.gateJournals.some(j => j.id === body.journal_id))) return capture(422, { message: 'Choose where the cash goes.', errors: { journal_id: ['Choose where the cash goes.'] } });
          let customer = data.gateCustomers.find(c => c.id === body.customer_id);
          // No buyer chosen and a driver named: the driver is the buyer, with a
          // contact of his own made once (owner, 2026-12-26; dekaerp bf9a6e8f7).
          const driver = customer ? null : gateDriver();
          if (driver === 'missing') return capture(422, { message: 'Choose the driver again.', errors: { gate_driver_id: ['Not found.'] } });
          if (driver) {
            customer = data.gateCustomers.find(c => c.id === driver.customer?.id);
            if (!customer) {
              customer = { id: 100 + data.gateCustomers.length, name: driver.name, price: data.walkInPrice, credit: false };
              data.gateCustomers.push(customer);
              driver.customer = { id: customer.id, name: customer.name };
            }
          }
          const id = 800 + data.gateSales.length + 1;
          const invoice = { id: 2600 + id, name: `INV-26${String(id).padStart(4, '0')}` };
          data.gateSales.push({ id, customer: customer ? { id: customer.id, name: customer.name } : null, product: { id: data.gateProducts[0].id, name: data.gateProducts[0].name }, quantity: String(quantity), remaining: String(quantity), payment: body.payment === 'credit' ? 'credit' : 'paid' });
          return capture(201, { data: { id, invoice, payment: body.payment === 'credit' ? 'credit' : 'paid' }, warnings: [] });
        });
      }
      if (req.method === 'GET' && sub === '/security-people') return can.gate_collections_for_others ? send(200, page(data.securityPeople)) : forbid();
      if (req.method === 'GET' && sub === '/collections' && q('filter[state]') === 'held' && can.handover) {
        // The office sees every guard's held money, with who holds it (A-GF-4).
        const who = row => { const p = data.securityPeople.find(x => x.id === row.user); return p ? { id: p.id, name: p.name } : null; };
        return send(200, page(data.collections.filter(x => x.state === 'held').map(x => ({ ...x, collected_by: who(x) }))));
      }
      if (req.method === 'GET' && sub === '/collections') {
        if (!money) return forbid();
        const rows = data.collections.filter(x => x.user === account.user.id).sort((a, b) => b.collected_at.localeCompare(a.collected_at) || a.id - b.id);
        // The server adds up what is held (lead, §8a): the phone shows it, never sums.
        const held = rows.filter(x => x.state === 'held').reduce((sum, x) => sum + Number(x.amount), 0).toFixed(2);
        const answer = page(rows);
        return send(200, { ...answer, meta: { ...answer.meta, total_held: held } });
      }
      if (req.method === 'POST' && sub === '/collections') {
        return replay((capture = send) => {
          if (!money) return capture(403, { message: 'This action is unauthorized.' });
          const forOther = body.collected_by_id !== undefined || body.collected_by_name !== undefined;
          if (forOther && !can.gate_collections_for_others) return capture(403, { message: 'You may record money only for yourself.' });
          if (body.collected_by_id !== undefined && body.collected_by_name !== undefined) return capture(422, { message: 'Choose the guard or type his name, not both.', errors: { collected_by_id: ['Choose the guard or type his name, not both.'] } });
          if (body.collected_by_id !== undefined && !data.securityPeople.some(x => x.id === body.collected_by_id)) return capture(422, { message: 'This person is not gate security.', errors: { collected_by_id: ['This person is not gate security.'] } });
          if (!(Number(body.amount) > 0)) return capture(422, { message: 'Type the amount.', errors: { amount: ['Type the amount.'] } });
          if (!['cash', 'mobile_money'].includes(body.method)) return capture(422, { message: 'Choose cash or mobile money.', errors: { method: ['Choose cash or mobile money.'] } });
          if (body.method === 'mobile_money' && !body.reference) return capture(422, { message: 'Type the reference.', errors: { reference: ['Type the reference.'] } });
          // Like v1.25.14: Mobile Money is taken for a load; cash may come without one.
          if (body.method === 'mobile_money' && !data.gateLoads.some(l => l.id === body.gate_load_id)) return capture(422, { message: 'Mobile Money is taken for a load. Choose the load first.', errors: { gate_load_id: ['Mobile Money is taken for a load. Choose the load first.'] } });
          const problem = gateTime(body.collected_at, 'collected at');
          if (problem) return capture(422, { message: problem, errors: { collected_at: [problem] } });
          const person = body.collected_by_id !== undefined ? data.securityPeople.find(x => x.id === body.collected_by_id) : null;
          const row = {
            id: 950 + data.collections.length + 1, user: person ? person.id : account.user.id,
            amount: Number(body.amount).toFixed(2), currency: 'GHS', method: body.method, reference: body.reference || null,
            collected_by_name: forOther ? (person ? person.name : body.collected_by_name) : null,
            source: forOther ? 'reported_by_phone' : 'own_phone', collected_at: body.collected_at, state: 'held', gate_load_id: body.gate_load_id ?? null,
          };
          data.collections.push(row);
          return capture(201, { data: row });
        });
      }
      return send(404, { message: 'Not found.' });
    }

    // A shift as the server answers it, with every figure worked out (plan 13 §8a).
    const shiftView = x => {
      const issued = x.issues.reduce((n, i) => n + i.outer_bags, 0);
      const kg = x.issues.reduce((n, i) => n + i.film_lot_ids.reduce((k, id) => k + Number((data.filmLots.find(f => f.id === id) || { kg: 0 }).kg), 0), 0);
      const finished = x.lines.reduce((n, l) => n + l.assigned - l.unused, 0);
      const waste = x.waste || 0;
      const expected = issued - finished - waste;
      const view = { id: x.id, name: x.name, date: x.date, state: x.state,
        issues: x.issues.map(i => ({ id: i.id, operator: i.operator, film_rolls: String(i.film_lot_ids.length), film_kg: i.film_lot_ids.reduce((k, id) => k + Number((data.filmLots.find(f => f.id === id) || { kg: 0 }).kg), 0).toFixed(1), outer_bags: String(i.outer_bags), issued_at: i.issued_at })),
        lines: x.lines.map(l => ({ bagger: l.bagger, assigned: String(l.assigned), unused: String(l.unused), finished: String(l.assigned - l.unused), exchanges: l.exchanges === null ? null : String(l.exchanges) })),
        waste: x.waste === null ? null : String(x.waste),
        figures: { bags_issued: String(issued), finished: String(finished), waste: String(waste), bags_used: String(finished + waste), film_kg: kg.toFixed(1), expected_return: String(expected) },
        bag_check: x.bag_check };
      return { view, finishedN: finished, expectedN: expected };
    };
    // ---- Factory day (plan 13 §6.6): the server works out every figure ------
    const dayView = () => {
      const d = data.factoryDay;
      const loads = data.gateLoads.filter(l => l.loaded_at.slice(0, 10) === d.date);
      const withInvoice = loads.filter(l => l.invoice !== 'waiting').reduce((s, l) => s + l.quantity, 0);
      const without = loads.filter(l => l.invoice === 'waiting').reduce((s, l) => s + l.quantity, 0);
      const expected = d.opening + d.produced - withInvoice - without - (d.truck_loads || 0);
      // Quantities as strings, like the server (lead, 2026-12-21).
      const s = n => (n === null || n === undefined ? null : String(n));
      const produced = data.factoryShifts.filter(x => x.date === d.date && x.state !== 'open').reduce((n, x) => n + shiftView(x).finishedN, 0);
      return { date: d.date, state: d.state, uom: 'bags', opening: s(d.opening), produced: s(produced), loaded_with_invoice: s(withInvoice), loaded_without_invoice: s(without), truck_loads: s(d.truck_loads),
        expected_closing: s(expected), floor_count: s(d.floor_count), difference: d.floor_count === null ? null : s(d.floor_count - expected),
        open_shifts: data.factoryShifts.filter(x => x.date === d.date && x.state === 'open').map(x => ({ id: x.id, name: x.name })),
        shifts: data.factoryShifts.filter(x => x.date === d.date).map(x => ({ id: x.id, name: x.name, state: x.state })), shift_names: ['morning', 'afternoon', 'night'], waiting_for_invoice: data.gateLoads.filter(l => l.invoice === 'waiting').length };
    };
    if (req.method === 'GET' && (path === '/water-factory/days/today' || path === `/water-factory/days/${data.factoryDay.date}`)) return can.day_close ? send(200, { data: dayView() }) : forbid();
    if (req.method === 'POST' && (m = path.match(/^\/water-factory\/days\/([\d-]+)\/close$/))) {
      return replay((capture = send) => {
        if (!can.day_close) return capture(403, { message: 'This action is unauthorized.' });
        const d = data.factoryDay;
        if (m[1] > d.date) return capture(422, { message: 'This day has not come yet.', errors: { date: ['Future date.'] } });
        if (m[1] !== d.date) return capture(404, { message: 'Not found.' });
        if (d.state === 'closed') return capture(200, { data: dayView(), warnings: [] });
        // Closing waits for every shift (plan 13 §6.6); waiting loads carry over and do not block.
        const openShifts = data.factoryShifts.filter(x => x.date === d.date && x.state === 'open');
        if (openShifts.length) return capture(422, { message: `Submit ${openShifts.map(s => s.name).join(', ')} first: a shift is still open.`, errors: { day: ['A shift is still open.'] } });
        const count = Number(body.floor_count);
        if (body.floor_count === undefined || body.floor_count === '' || !Number.isInteger(count) || count < 0) return capture(422, { message: 'Type the bags counted on the floor.', errors: { floor_count: ['Type the bags counted on the floor.'] } });
        Object.assign(d, { floor_count: count, state: 'closed' });
        return capture(201, { data: dayView(), warnings: [] });
      });
    }

    // ---- Shifts in gate mode (plan 13 §6.1 to §6.3): the server works out every figure ----
    const shiftById = id => data.factoryShifts.find(x => x.id === Number(id));
    const shiftOpenOr = (capture, shift, state = 'open') => {
      if (!shift) return capture(404, { message: 'Not found.' });
      if (shift.state !== state) return capture(422, { message: state === 'open' ? 'This shift is already submitted.' : 'Submit the shift first.', errors: { shift: ['Wrong state.'] } });
      return null;
    };
    const whole = v => v !== undefined && v !== null && v !== '' && Number.isInteger(Number(v)) && Number(v) >= 0;
    if (req.method === 'GET' && path === '/water-factory/materials') return can.materials ? send(200, { data: { film_lots: data.filmLots, operators: data.shiftOperators } }) : forbid();
    if (req.method === 'GET' && path === '/water-factory/baggers') return can.bagger_register ? send(200, page(data.baggers)) : forbid();
    if (req.method === 'GET' && (m = path.match(/^\/water-factory\/shifts\/(\d+)$/))) {
      if (!can.materials && !can.bagger_register) return forbid();
      const shift = shiftById(m[1]);
      return shift ? send(200, { data: shiftView(shift).view }) : send(404, { message: 'Not found.' });
    }
    if (req.method === 'POST' && (m = path.match(/^\/water-factory\/days\/([\d-]+)\/shifts$/))) {
      return replay((capture = send) => {
        if (!can.materials && !can.bagger_register) return capture(403, { message: 'This action is unauthorized.' });
        if (m[1] !== data.factoryDay.date || data.factoryDay.state !== 'open') return capture(422, { message: 'This day is closed.', errors: { date: ['Closed.'] } });
        if (!['morning', 'afternoon', 'night'].includes(body.name)) return capture(422, { message: 'Choose the shift.', errors: { name: ['Choose the shift.'] } });
        if (data.factoryShifts.some(x => x.date === m[1] && x.name === body.name)) return capture(422, { message: 'This shift is already open today.', errors: { name: ['Already open.'] } });
        const shift = { id: 300 + data.factoryShifts.length + 1, name: body.name, date: m[1], state: 'open', waste: null, issues: [], lines: [], bag_check: null };
        data.factoryShifts.push(shift);
        return capture(201, { data: shiftView(shift).view });
      });
    }
    if (req.method === 'POST' && (m = path.match(/^\/water-factory\/shifts\/(\d+)\/issues$/))) {
      return replay((capture = send) => {
        if (!can.materials) return capture(403, { message: 'This action is unauthorized.' });
        const shift = shiftById(m[1]);
        const wrong = shiftOpenOr(capture, shift); if (wrong) return wrong;
        const operator = data.shiftOperators.find(x => x.id === body.operator_id);
        if (!operator) return capture(422, { message: 'Choose who receives the materials.', errors: { operator_id: ['Choose who receives the materials.'] } });
        const lots = (body.film_lot_ids || []).map(id => data.filmLots.find(x => x.id === id));
        if (lots.some(x => !x)) return capture(422, { message: 'This roll is not in the store.', errors: { film_lot_ids: ['Not in the store.'] } });
        if (!whole(body.outer_bags || 0)) return capture(422, { message: 'Type whole bags.', errors: { outer_bags: ['Type whole bags.'] } });
        if (!lots.length && !Number(body.outer_bags)) return capture(422, { message: 'Issue film rolls or bags.', errors: { film_lot_ids: ['Issue film rolls or bags.'] } });
        shift.issues.push({ id: 400 + shift.issues.length + 10, operator, film_lot_ids: body.film_lot_ids || [], outer_bags: Number(body.outer_bags || 0), issued_at: new Date().toISOString() });
        return capture(201, { data: shiftView(shift).view });
      });
    }
    if (req.method === 'PUT' && (m = path.match(/^\/water-factory\/shifts\/(\d+)\/bagger-lines\/(\d+)$/))) {
      return replay((capture = send) => {
        if (!can.bagger_register) return capture(403, { message: 'This action is unauthorized.' });
        const shift = shiftById(m[1]);
        const wrong = shiftOpenOr(capture, shift); if (wrong) return wrong;
        const bagger = data.baggers.find(x => x.id === Number(m[2]));
        if (!bagger) return capture(422, { message: 'This bagger is not on the list.', errors: { bagger: ['Not on the list.'] } });
        if (!whole(body.assigned) || !whole(body.unused)) return capture(422, { message: 'Type whole bags.', errors: { assigned: ['Type whole bags.'] } });
        if (Number(body.unused) > Number(body.assigned)) return capture(422, { message: 'Unused cannot be more than assigned.', errors: { unused: ['Unused cannot be more than assigned.'] } });
        const line = { bagger, assigned: Number(body.assigned), unused: Number(body.unused), exchanges: whole(body.exchanges) ? Number(body.exchanges) : null };
        const at = shift.lines.findIndex(x => x.bagger.id === bagger.id);
        if (at >= 0) shift.lines[at] = line; else shift.lines.push(line);
        return capture(200, { data: shiftView(shift).view });
      });
    }
    if (req.method === 'PUT' && (m = path.match(/^\/water-factory\/shifts\/(\d+)\/waste$/))) {
      return replay((capture = send) => {
        if (!can.bagger_register) return capture(403, { message: 'This action is unauthorized.' });
        const shift = shiftById(m[1]);
        const wrong = shiftOpenOr(capture, shift); if (wrong) return wrong;
        if (!whole(body.waste)) return capture(422, { message: 'Type whole bags.', errors: { waste: ['Type whole bags.'] } });
        shift.waste = Number(body.waste);
        return capture(200, { data: shiftView(shift).view });
      });
    }
    if (req.method === 'POST' && (m = path.match(/^\/water-factory\/shifts\/(\d+)\/submit$/))) {
      return replay((capture = send) => {
        if (!can.bagger_register) return capture(403, { message: 'This action is unauthorized.' });
        const shift = shiftById(m[1]);
        const wrong = shiftOpenOr(capture, shift); if (wrong) return wrong;
        if (!shift.lines.length) return capture(422, { message: 'Add at least one bagger first.', errors: { lines: ['Add a bagger.'] } });
        if (shift.waste === null) return capture(422, { message: 'Type the packaging waste first.', errors: { waste: ['Type the waste.'] } });
        shift.state = 'submitted';
        // Exchanges are information only; more exchanges than waste is a warning (plan 13 §6.2).
        const exchanges = shift.lines.reduce((n, l) => n + (l.exchanges || 0), 0);
        return capture(201, { data: shiftView(shift).view, warnings: exchanges > shift.waste ? [`Exchanges (${exchanges}) are more than the waste counted (${shift.waste}).`] : [] });
      });
    }
    if (req.method === 'POST' && (m = path.match(/^\/water-factory\/shifts\/(\d+)\/returns$/))) {
      return replay((capture = send) => {
        if (!can.materials) return capture(403, { message: 'This action is unauthorized.' });
        const shift = shiftById(m[1]);
        const wrong = shiftOpenOr(capture, shift, 'submitted'); if (wrong) return wrong;
        if (!whole(body.outer_bags)) return capture(422, { message: 'Type the bags counted.', errors: { outer_bags: ['Type the bags counted.'] } });
        const expected = shiftView(shift).expectedN;
        const diff = Number(body.outer_bags) - expected;
        shift.bag_check = { expected_return: String(expected), actual_return: String(Number(body.outer_bags)), difference: String(diff) };
        shift.state = 'returned';
        // A difference goes to the list; nothing is forced to balance (plan 13 §6.3).
        if (diff !== 0) data.differences.push({ id: 1100 + data.differences.length + 10, kind: diff < 0 ? 'bags_short' : 'bags_over', quantity: String(Math.abs(diff)), amount: null, currency_id: null, state: 'open', date: shift.date, source: `${shift.name} shift: bag check`, person: null, after_closing: false, decided_by: null, decided_at: null, reason: null, charged_to: null });
        return capture(201, { data: shiftView(shift).view });
      });
    }

    // ---- Differences (plan 13 §6.7, names as the lead set them) --------------
    const decides = can.differences;
    if (req.method === 'GET' && path === '/water-factory/differences') {
      if (!decides) return forbid();
      const state = q('filter[state]');
      return send(200, page(data.differences.filter(x => !state || x.state === state).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)));
    }
    if (req.method === 'GET' && path === '/water-factory/people') return decides ? send(200, page(data.differencePeople)) : forbid();
    // decide, and the later undo and change (lead, 2026-12-22): same right, Idempotency-Key on each.
    if (req.method === 'POST' && (m = path.match(/^\/water-factory\/differences\/(\d+)\/(decide|undo|change)$/))) {
      return replay((capture = send) => {
        if (!decides) return capture(403, { message: 'This action is unauthorized.' });
        const row = data.differences.find(x => x.id === Number(m[1]));
        if (!row) return capture(404, { message: 'Not found.' });
        const action = m[2];
        const decided = row.state === 'written_off' || row.state === 'charged';
        if (action === 'decide' && row.state !== 'open') return capture(422, { message: 'This difference is already decided.', errors: { decision: ['Already decided.'] } });
        if (action !== 'decide' && !decided) return capture(422, { message: 'This difference is not decided.', errors: { decision: ['Not decided.'] } });
        if (action === 'undo') {
          if (!String(body.reason || '').trim()) return capture(422, { message: 'Say why.', errors: { reason: ['Say why.'] } });
          if (row.stock_gone) return capture(422, { message: 'The stock has gone since, so this cannot be undone.', errors: { stock: ['The stock has gone since.'] } });
          Object.assign(row, { state: 'open', reason: null, charged_to: null, decided_by: null, decided_at: null });
          return capture(201, { data: row });
        }
        if (!['write_off', 'charge'].includes(body.decision)) return capture(422, { message: 'Choose write off or charge.', errors: { decision: ['Choose write off or charge.'] } });
        if (!String(body.reason || '').trim()) return capture(422, { message: 'Say why.', errors: { reason: ['Say why.'] } });
        let person = null;
        if (body.decision === 'charge') {
          if (row.kind.endsWith('_over')) return capture(422, { message: 'A surplus can only be written off.', errors: { decision: ['A surplus can only be written off.'] } });
          // charged_user_id defaults to the row's suggested person (lead, GF-9).
          person = body.charged_user_id ? data.differencePeople.find(x => x.id === body.charged_user_id) : row.person;
          if (!person) return capture(422, { message: 'Choose a person.', errors: { charged_user_id: ['Choose the person to charge.'] } });
        }
        Object.assign(row, { state: body.decision === 'charge' ? 'charged' : 'written_off', reason: body.reason, charged_to: person, decided_by: { id: account.user.id, name: account.user.name }, decided_at: new Date().toISOString() });
        return capture(201, { data: row });
      });
    }

    if (req.method === 'POST' && path === '/water-factory/handovers') {
      return replay((capture = send) => {
        if (!can.handover) return capture(403, { message: 'This action is unauthorized.' });
        const rows = (body.collection_ids || []).map(id => data.collections.find(x => x.id === id));
        if (!rows.length || rows.some(r => !r || r.state !== 'held')) return capture(422, { message: 'Some of this money was already handed over. Refresh the list.', errors: { collection_ids: ['Already handed over.'] } });
        if (!data.gateJournals.some(j => j.id === body.journal_id)) return capture(422, { message: 'Choose where the cash goes.', errors: { journal_id: ['Choose where the cash goes.'] } });
        const counted = Number(body.counted);
        if (!(counted >= 0)) return capture(422, { message: 'Type what you counted.', errors: { counted: ['Type what you counted.'] } });
        const expected = rows.reduce((sum, r) => sum + Number(r.amount), 0);
        // Like v1.25.7: a count above what was recorded is refused; a short count is the holder's difference.
        if (counted > expected) return capture(422, { message: 'The count is more than security recorded. Count again, or ask security to record the rest.', errors: { counted: ['More than recorded.'] } });
        rows.forEach(r => { r.state = 'handed_over'; });
        const handover = { id: 1000 + data.handovers.length + 1, recorded: expected.toFixed(2), counted: counted.toFixed(2), difference: Math.max(0, expected - counted).toFixed(2) };
        data.handovers.push(handover);
        return capture(201, { data: handover });
      });
    }

    // ---- Draft sales (plan MA-A4, proposed shapes) --------------------------
    // A quotation from the phone, maybe late from the outbox: Idempotency-Key,
    // prices from the price list when none is sent, never confirmed here.
    if (path === '/sales/form-options' || path === '/sales/orders') {
      if (!can.sales) return forbid();
      const SALE_PRODUCTS = [{ id: 601, name: 'Sachet water (bag)', uom: 'bags', price_unit: '6.00' }, { id: 602, name: 'Bottled water 500 ml (pack)', uom: 'packs', price_unit: '18.00' }];
      const SALE_CUSTOMERS = [{ id: 81, name: 'Example Mini Mart' }, { id: 82, name: 'Sample Cold Store' }, { id: 83, name: 'Demo Wholesale' }];
      if (req.method === 'GET' && path === '/sales/form-options') {
        return send(200, { data: { currency: 'GHS', payment_terms: [{ id: 1, name: 'Immediate payment' }, { id: 2, name: '15 days' }], default_payment_term_id: 1, customers: SALE_CUSTOMERS, products: SALE_PRODUCTS } });
      }
      if (req.method === 'POST' && path === '/sales/orders') {
        return replay((capture = send) => {
          const customer = SALE_CUSTOMERS.find(c => c.id === body.partner_id);
          if (!customer) return capture(422, { message: 'Choose the customer.', errors: { partner_id: ['Choose the customer.'] } });
          if (![1, 2].includes(body.payment_term_id)) return capture(422, { message: 'Choose the payment terms.', errors: { payment_term_id: ['Choose the payment terms.'] } });
          if (!body.date_order || !Number.isFinite(Date.parse(body.date_order))) return capture(422, { message: 'Choose the date.', errors: { date_order: ['Choose the date.'] } });
          const lines = Array.isArray(body.lines) ? body.lines : [];
          if (!lines.length) return capture(422, { message: 'Add at least one product.', errors: { lines: ['Add at least one product.'] } });
          for (const [i, line] of lines.entries()) {
            if (!SALE_PRODUCTS.some(p => p.id === line.product_id)) return capture(422, { message: 'Choose the product.', errors: { [`lines.${i}.product_id`]: ['Choose the product.'] } });
            if (!(Number(line.product_qty) > 0)) return capture(422, { message: 'Type a quantity above zero.', errors: { [`lines.${i}.product_qty`]: ['Type a quantity above zero.'] } });
          }
          data.saleOrders = data.saleOrders || [];
          const priced = lines.map(line => { const price = line.price_unit ?? SALE_PRODUCTS.find(p => p.id === line.product_id).price_unit; return { product_id: line.product_id, product_qty: String(line.product_qty), price_unit: Number(price).toFixed(2), price_subtotal: (Number(price) * Number(line.product_qty)).toFixed(2) }; });
          const order = { id: 9100 + data.saleOrders.length + 1, name: 'S' + String(data.saleOrders.length + 1).padStart(5, '0'), state: 'draft', partner: customer, date_order: body.date_order, note: body.note || null, lines: priced, amount_total: priced.reduce((sum, l) => sum + Number(l.price_subtotal), 0).toFixed(2) };
          data.saleOrders.push(order);
          return capture(201, { data: order });
        });
      }
    }

    // ---- Fleet booking (lead's contract, 2026-12-22) ------------------------
    // Online only. The buttons follow `actions`, worked out here as the server would.
    if (path.startsWith('/fleet/') && path !== '/fleet/fuel-entries') {
      if (!can.fleet_booking) return forbid();
      const reviewer = can.fleet_booking_review === true;
      const PURPOSES = { client_visit: 'Client visit', delivery: 'Delivery', bank: 'Bank', airport: 'Airport', training: 'Training', other: 'Other' };
      const LABELS = { requested: 'Requested', approved: 'Approved', in_use: 'In use', returned: 'Returned', refused: 'Refused', cancelled: 'Cancelled', no_show: 'No show' };
      const mine = b => b.requester.id === account.user.id;
      const opensAt = b => Date.parse(b.starts_at) - 60 * 60 * 1000;
      // The lead's final row (2026-12-22 evening): purpose as {value,label}, `mine`, no decided_by.
      const view = ({ decided_by, purpose, ...b }) => ({
        ...b, driver: b.driver || null, state_label: LABELS[b.state], purpose: { value: purpose, label: PURPOSES[purpose] || purpose }, mine: mine(b), created_at: b.created_at || b.starts_at,
        actions: {
          cancel: (mine(b) || reviewer) && ['requested', 'approved'].includes(b.state),
          check_out: mine(b) && b.state === 'approved' && Date.now() >= opensAt(b),
          check_in: mine(b) && b.state === 'in_use',
          approve: reviewer && b.state === 'requested',
          refuse: reviewer && b.state === 'requested',
          reschedule: reviewer && ['requested', 'approved'].includes(b.state),
          // Lead, v1.25.21: the same checks as POST bookings/{id}/driver.
          driver: reviewer && !mine(b) && b.needs_driver && ['requested', 'approved'].includes(b.state),
        },
      });
      const clash = (v, from, until, except) => data.bookings.some(b => b.id !== except && b.vehicle && b.vehicle.id === v.id && ['approved', 'in_use'].includes(b.state) && Date.parse(b.starts_at) < until && Date.parse(b.ends_at) > from);
      const driverBusy = (d, from, until, except) => data.bookings.some(b => b.id !== except && b.driver && b.driver.id === d.id && ['approved', 'in_use'].includes(b.state) && Date.parse(b.starts_at) < until && Date.parse(b.ends_at) > from);
      const windowError = (from, until) => (!Number.isFinite(from) || !Number.isFinite(until) ? 'Choose when you need it.' : until <= from ? 'The end must be after the start.' : null);
      const bookingId = path.match(/^\/fleet\/bookings\/(\d+)/);
      const booking = bookingId ? data.bookings.find(b => b.id === Number(bookingId[1])) : null;
      if (bookingId && !booking) return send(404, { message: 'Not found.' });
      if (req.method === 'GET' && path === '/fleet/booking-options') {
        return send(200, { data: { purposes: Object.entries(PURPOSES).map(([value, label]) => ({ value, label })), vehicle_types: [{ id: 1, name: 'Saloon' }, { id: 2, name: 'Pick-up' }, { id: 3, name: 'Minibus' }], may_request: true, may_review: reviewer } });
      }
      if (req.method === 'GET' && path === '/fleet/vehicles/free') {
        const from = Date.parse(q('from') || ''), until = Date.parse(q('until') || '');
        const problem = windowError(from, until);
        if (problem) return invalid('from', problem);
        // booking_id (managers): leave that booking out, to choose a car for its approval.
        const except = reviewer && q('booking_id') ? Number(q('booking_id')) : undefined;
        return send(200, { data: data.fleetVehicles.filter(v => !clash(v, from, until, except)).map(({ id, name, registration }) => ({ id, name, registration })) });
      }
      // Proposed to the lead (v1.25.20 has no list yet): free drivers, the shape of vehicles/free.
      if (req.method === 'GET' && path === '/fleet/drivers/free') {
        if (!reviewer) return forbid();
        const from = Date.parse(q('from') || ''), until = Date.parse(q('until') || '');
        const problem = windowError(from, until);
        if (problem) return invalid('from', problem);
        const except = q('booking_id') ? Number(q('booking_id')) : undefined;
        return send(200, { data: data.fleetDrivers.filter(d => d.active && !driverBusy(d, from, until, except)).map(({ id, name }) => ({ id, name })) });
      }
      if (req.method === 'GET' && path === '/fleet/bookings') {
        if (!q('filter[mine]') && !reviewer) return forbid();
        const states = (q('filter[state]') || '').split(',').filter(Boolean);
        const rows = data.bookings.filter(b => (!q('filter[mine]') || mine(b)) && (!states.length || states.includes(b.state))).sort((a, b) => b.starts_at.localeCompare(a.starts_at) || b.id - a.id);
        return send(200, page(rows.map(view)));
      }
      if (req.method === 'GET' && booking && path === `/fleet/bookings/${booking.id}`) {
        if (!mine(booking) && !reviewer) return send(404, { message: 'Not found.' });
        return send(200, { data: view(booking) });
      }
      if (req.method === 'POST' && path === '/fleet/bookings') {
        return replay((capture = send) => {
          const from = Date.parse(body.starts_at || ''), until = Date.parse(body.ends_at || '');
          const problem = windowError(from, until);
          if (problem) return capture(422, { message: problem, errors: { starts_at: [problem] } });
          if ((until - from) / 3600000 > 72) return capture(422, { message: 'A booking can last at most 72 hours.', errors: { ends_at: ['At most 72 hours.'] } });
          if (!PURPOSES[body.purpose]) return capture(422, { message: 'Choose the purpose.', errors: { purpose: ['Choose the purpose.'] } });
          if (!String(body.reason || '').trim()) return capture(422, { message: 'Say why you need it.', errors: { reason: ['Say why you need it.'] } });
          const vehicle = body.vehicle_id ? data.fleetVehicles.find(v => v.id === body.vehicle_id) : null;
          if (body.vehicle_id && (!vehicle || clash(vehicle, from, until))) return capture(422, { message: 'This vehicle is not free then.', errors: { vehicle_id: ['Not free then.'] } });
          const type = body.vehicle_type_id ? [{ id: 1, name: 'Saloon' }, { id: 2, name: 'Pick-up' }, { id: 3, name: 'Minibus' }].find(x => x.id === body.vehicle_type_id) : null;
          const row = { id: 7000 + data.bookings.length + 1, state: 'requested', starts_at: body.starts_at, ends_at: body.ends_at, purpose: body.purpose, reason: String(body.reason).trim(), destination: body.destination || null, passengers: body.passengers ?? null, needs_driver: Boolean(body.needs_driver), vehicle: vehicle ? { id: vehicle.id, name: vehicle.name, registration: vehicle.registration } : null, vehicle_type: type, requester: { id: account.user.id, name: account.user.name }, decided_by: null, decided_at: null, decision_note: null, checked_out_at: null, odometer_out: null, fuel_out: null, checked_in_at: null, odometer_in: null, fuel_in: null, damage_reported: false, return_note: null };
          data.bookings.push(row);
          return capture(201, { data: view(row), warnings: [] });
        });
      }
      // Change the driver (lead, v1.25.21): a manager, a booking that needs one,
      // still requested or approved; null clears it.
      if (req.method === 'POST' && booking && path.endsWith('/driver')) {
        return replay((capture = send) => {
          const refuse = (field, message) => capture(422, { message, errors: { [field]: [message] } });
          if (!reviewer || mine(booking)) return refuse('state', 'You cannot decide on this booking.');
          if (!booking.needs_driver) return refuse('driver_id', 'This booking is self-drive; it takes no driver.');
          if (!['requested', 'approved'].includes(booking.state)) return refuse('driver_id', 'The driver can no longer be changed.');
          if (!('driver_id' in body)) return refuse('driver_id', 'The driver id field must be present.');
          if (body.driver_id === null) { booking.driver = null; return capture(200, { data: view(booking), warnings: [] }); }
          const found = data.fleetDrivers.find(d => d.id === Number(body.driver_id));
          if (!found || !found.active) return refuse('driver_id', 'Choose an active driver of this company.');
          if (driverBusy(found, Date.parse(booking.starts_at), Date.parse(booking.ends_at), booking.id)) return refuse('driver_id', 'This driver is busy then.');
          booking.driver = { id: found.id, name: found.name };
          return capture(200, { data: view(booking), warnings: [] });
        });
      }
      if (req.method === 'POST' && booking && (m = path.match(/\/(cancel|approve|refuse|reschedule|check-out|check-in)$/))) {
        return replay((capture = send) => {
          const actions = view(booking).actions;
          const action = m[1];
          const allowed = { cancel: actions.cancel, approve: actions.approve, refuse: actions.refuse, reschedule: actions.reschedule, 'check-out': actions.check_out, 'check-in': actions.check_in }[action];
          if (!allowed) return capture(422, { message: 'This cannot be done to this booking now.', errors: { state: ['Not allowed now.'] } });
          const reading = String(body.odometer ?? '').trim();
          const fuel = Number(body.fuel);
          const decided = { decided_by: { id: account.user.id, name: account.user.name }, decided_at: new Date().toISOString() };
          if (action === 'cancel' && !mine(booking) && !String(body.reason || '').trim()) return capture(422, { message: 'Say why you cancel it.', errors: { reason: ['Say why you cancel it.'] } });
          if (action === 'cancel') Object.assign(booking, { state: 'cancelled' });
          if (action === 'approve') {
            const vehicle = body.vehicle_id ? data.fleetVehicles.find(v => v.id === body.vehicle_id) : booking.vehicle && data.fleetVehicles.find(v => v.id === booking.vehicle.id);
            if (!vehicle) return capture(422, { message: 'Choose the vehicle to give.', errors: { vehicle_id: ['Choose the vehicle.'] } });
            if (clash(vehicle, Date.parse(booking.starts_at), Date.parse(booking.ends_at), booking.id)) return capture(422, { message: 'This vehicle is not free then.', errors: { vehicle_id: ['Not free then.'] } });
            let driver = null;
            if (body.driver_id !== undefined && body.driver_id !== null) {
              const found = data.fleetDrivers.find(d => d.id === Number(body.driver_id));
              const refuse = message => capture(422, { message, errors: { driver_id: [message] } });
              if (!booking.needs_driver) return refuse('This booking is self-drive; it takes no driver.');
              if (!found || !found.active) return refuse('Choose an active driver of this company.');
              if (driverBusy(found, Date.parse(booking.starts_at), Date.parse(booking.ends_at), booking.id)) return refuse('This driver is busy then.');
              driver = { id: found.id, name: found.name };
            }
            Object.assign(booking, { state: 'approved', driver, vehicle: { id: vehicle.id, name: vehicle.name, registration: vehicle.registration }, decision_note: body.note || null, ...decided });
          }
          if (action === 'refuse') {
            if (!String(body.reason || '').trim()) return capture(422, { message: 'Say why.', errors: { reason: ['Say why.'] } });
            Object.assign(booking, { state: 'refused', decision_note: String(body.reason).trim(), ...decided });
          }
          if (action === 'reschedule') {
            const from = Date.parse(body.starts_at || ''), until = Date.parse(body.ends_at || '');
            const problem = windowError(from, until);
            if (problem) return capture(422, { message: problem, errors: { starts_at: [problem] } });
            Object.assign(booking, { starts_at: body.starts_at, ends_at: body.ends_at });
          }
          if (action === 'check-out' || action === 'check-in') {
            if (!/^\d+(\.\d)?$/.test(reading)) return capture(422, { message: 'Type the odometer reading.', errors: { odometer: ['Type the odometer reading.'] } });
            if (!(fuel >= 0 && fuel <= 100)) return capture(422, { message: 'Choose the fuel level.', errors: { fuel: ['Choose the fuel level.'] } });
            const vehicle = data.fleetVehicles.find(v => v.id === booking.vehicle.id);
            if (action === 'check-out') {
              if (Number(reading) < Number(vehicle.last_odometer)) return capture(422, { message: `The reading is below the last return (${vehicle.last_odometer}).`, errors: { odometer: ['Below the last return.'] } });
              Object.assign(booking, { state: 'in_use', checked_out_at: new Date().toISOString(), odometer_out: Number(reading).toFixed(1), fuel_out: fuel });
            } else {
              if (Number(reading) < Number(booking.odometer_out)) return capture(422, { message: 'The reading is below the one at pick-up.', errors: { odometer: ['Below the pick-up reading.'] } });
              const damage = body.damage === true || body.damage === 'true' || body.damage === '1';
              if (damage && !String(body.note || '').trim()) return capture(422, { message: 'Say what is damaged.', errors: { note: ['Say what is damaged.'] } });
              vehicle.last_odometer = Number(reading).toFixed(1);
              Object.assign(booking, { state: 'returned', checked_in_at: new Date().toISOString(), odometer_in: Number(reading).toFixed(1), fuel_in: fuel, damage_reported: damage, return_note: body.note || null });
            }
          }
          return capture(201, { data: view(booking), warnings: [] });
        });
      }
      return send(404, { message: 'Not found.' });
    }

    // ---- Driver (lead's contract, v1.25.19) -------------------------------
    // Only the driver's own trips; any refusal is one 404. Each write carries
    // an Idempotency-Key and answers the whole trip row again.
    if (path.startsWith('/logistics/driver/')) {
      if (!can.driver) return send(404, { message: 'Not found.' });
      const TRIP_LABELS = { planned: 'Planned', assigned: 'Assigned', dispatched: 'Dispatched', in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled' };
      const open = trip => ['dispatched', 'in_progress'].includes(trip.state);
      const row = trip => ({
        id: trip.id, name: trip.name, state: trip.state, state_label: TRIP_LABELS[trip.state],
        planned_start_at: trip.planned_start_at, planned_end_at: trip.planned_end_at, actual_start_at: trip.actual_start_at, actual_end_at: trip.actual_end_at,
        vehicle: trip.vehicle,
        stops: trip.stops.map(stop => {
          const deliverable = stop.type === 'delivery' && trip.state === 'in_progress' && !['departed', 'skipped'].includes(stop.state) && stop.shipment?.state === 'out_for_delivery';
          return { ...stop, actions: { deliver: deliverable, fail: deliverable } };
        }),
        actions: { start: trip.state === 'dispatched', complete: trip.state === 'in_progress', fuel: open(trip) && Boolean(trip.vehicle), problem: !['completed', 'cancelled'].includes(trip.state) },
      });
      const refuse = (field, message) => ({ status: 422, body: { message, errors: { [field]: [message] } } });
      const tripOf = id => data.trips.find(x => x.id === Number(id));
      if (req.method === 'GET' && path === '/logistics/driver/trips') {
        return send(200, { data: data.trips.filter(x => open(x) || (x.state === 'completed' && (x.actual_end_at || '').slice(0, 10) === day(0))).map(row) });
      }
      if (req.method === 'GET' && (m = path.match(/^\/logistics\/driver\/trips\/(\d+)$/))) {
        const trip = tripOf(m[1]);
        return trip ? send(200, { data: row(trip) }) : send(404, { message: 'Not found.' });
      }
      if (req.method === 'POST' && (m = path.match(/^\/logistics\/driver\/trips\/(\d+)\/(start|complete|stops\/(\d+)\/(deliver|fail)|fuel-entries|problems)$/))) {
        return replay((capture = send) => {
          const trip = tripOf(m[1]);
          if (!trip) return capture(404, { message: 'Not found.' });
          const fail = (field, message) => { const r = refuse(field, message); return capture(r.status, r.body); };
          const action = m[4] || m[2];
          // The phone's own time (lead, v1.25.22): 72 hours back to 5 minutes ahead, else 422.
          if (body.happened_at != null) {
            const at = Date.parse(body.happened_at);
            if (Number.isNaN(at)) return fail('happened_at', 'That is not a valid date and time.');
            if (at > Date.now() + 5 * 60e3 || at < Date.now() - 72 * 3600e3) return fail('happened_at', 'The time must be within the last 72 hours and not in the future.');
          }
          if (action === 'start') {
            if (trip.state !== 'dispatched') return fail('state', 'Only a dispatched trip can be started.');
            Object.assign(trip, { state: 'in_progress', actual_start_at: new Date().toISOString() });
          } else if (action === 'complete') {
            if (trip.state !== 'in_progress') return fail('state', 'Only a trip in progress can be completed.');
            Object.assign(trip, { state: 'completed', actual_end_at: new Date().toISOString() });
          } else if (action === 'deliver' || action === 'fail') {
            const stop = trip.stops.find(x => x.id === Number(m[3]));
            if (!stop) return capture(404, { message: 'Not found.' });
            if (trip.state !== 'in_progress' || stop.shipment?.state !== 'out_for_delivery') return fail('state', 'This shipment is not out for delivery.');
            if (action === 'deliver') {
              if (!String(body.recipient_name || '').trim()) return fail('recipient_name', 'The recipient name field is required.');
              Object.assign(stop, { state: 'departed' }); stop.shipment.state = 'delivered';
            } else {
              if (!String(body.reason || '').trim()) return fail('reason', 'The reason field is required.');
              stop.shipment.state = 'failed_delivery';
            }
          } else if (action === 'fuel-entries') {
            if (!trip.vehicle) return fail('trip', 'This trip has no vehicle.');
            if (!(Number(body.litres) > 0)) return fail('litres', 'The litres field is required.');
            if (body.amount === undefined || body.amount === null || body.amount === '') return fail('amount', 'The amount field is required.');
            if (!['diesel', 'petrol', 'lpg'].includes(body.fuel_type)) return fail('fuel_type', 'The selected fuel type is invalid.');
            if (body.odometer === undefined || body.odometer === null || body.odometer === '') return fail('odometer', 'The odometer field is required.');
            if (Number(body.odometer) < trip.last_odometer) return fail('odometer', 'The odometer cannot be below the vehicle\'s highest reading (' + trip.last_odometer + ' km).');
            trip.last_odometer = Number(body.odometer);
            data.fuelEntries.push({ trip: trip.id, litres: body.litres, amount: body.amount, odometer: body.odometer, fuel_type: body.fuel_type, has_receipt: Boolean(body.receipt_base64) });
          } else {
            if (!['breakdown', 'accident', 'damage', 'delay', 'road', 'other'].includes(body.kind)) return fail('kind', 'The selected kind is invalid.');
            if (!String(body.description || '').trim()) return fail('description', 'The description field is required.');
            data.tripProblems.push({ trip: trip.id, kind: body.kind, description: String(body.description).trim() });
          }
          return capture(200, { data: row(trip) });
        });
      }
      return send(404, { message: 'Not found.' });
    }

    // ---- Manufacturing ----------------------------------------------------
    if (req.method === 'GET' && path === '/manufacturing/orders') {
      if (!can.manufacturing) return forbid();
      // Like the server: exact states (comma list), a day, earliest first, paged.
      const states = q('filter[state]') ? q('filter[state]').split(',') : null;
      const onDay = q('filter[scheduled]') === 'today' ? day(0) : q('filter[scheduled]');
      const rows = data.orders
        .filter(o => !states || states.includes(o.state))
        .filter(o => !onDay || o.scheduled_at.slice(0, 10) === onDay)
        .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at) || a.id - b.id);
      return send(200, page(rows));
    }
    if (req.method === 'GET' && path === '/water-factory/shifts/form-options') {
      if (!can.manufacturing) return forbid();
      return send(200, { data: { shift_names: ['morning', 'afternoon', 'night'], products: data.shiftProducts } });
    }
    // A shift names a product; the server makes the order for it itself.
    if (req.method === 'POST' && path === '/water-factory/shifts') {
      if (!can.manufacturing) return forbid();
      if (!body.submission_key) return invalid('submission_key', 'The submission key field is required.');
      const id = `${company}:${body.submission_key}`;
      const hash = crypto.createHash('sha256').update(raw).digest('hex');
      const seen = shifts.get(id);
      if (seen) return seen.hash === hash ? send(200, { data: seen.shift }) : send(409, { message: 'This shift was already sent with other figures.' });
      if (body.manufacturing_order_id !== undefined) return invalid('manufacturing_order_id', 'The manufacturing order id field is prohibited.');
      const product = data.shiftProducts.find(p => p.id === body.product_id);
      if (!product) return invalid('product_id', 'Choose a product.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(body.produced_on || '') || body.produced_on > day(0)) return invalid('produced_on', 'Choose a day that is not in the future.');
      if (!body.shift_name) return invalid('shift_name', 'Choose a shift.');
      if (!(body.good_quantity > 0)) return invalid('good_quantity', 'The good quantity must be more than 0.');
      if (body.rejected_quantity !== undefined && !(body.rejected_quantity >= 0)) return invalid('rejected_quantity', 'The rejected quantity must be 0 or more.');
      if (product.components.some(c => !(body.materials || []).some(used => used.product_id === c.product_id && used.quantity >= 0))) return invalid('materials', 'Enter what was used of every material.');
      const film = product.components.find(c => c.needs_lot);
      if (film && !film.lots.some(lot => lot.id === body.film_lot_id)) return invalid('film_lot_id', 'Choose the film lot.');
      const slot = [company, product.id, body.produced_on, body.shift_name].join(':');
      if ([...shifts.values()].some(s => s.slot === slot)) return invalid('shift_name', 'This shift was already recorded for that day.');
      const lotId = nextId++;
      const lot = { id: lotId, name: `LOT-${lotId}` };
      const shift = { id: nextId++, submission_key: body.submission_key, state: 'submitted', lot };
      data.batches[lotId] = { lot: { ...lot, product: product.name }, quality_state: 'held', reason: null, produced_at: `${body.produced_on}T06:00:00+00:00`, checks: CHECKS };
      shifts.set(id, { hash, slot, shift });
      return send(201, { data: shift });
    }
    if (req.method === 'GET' && path === '/water-factory/batches') {
      if (!can.quality_check) return forbid();
      const state = q('filter[quality_state]');
      return send(200, page(Object.values(data.batches).filter(b => !state || b.quality_state === state).map(({ checks, ...row }) => row)));
    }
    if ((m = path.match(/^\/water-factory\/batches\/(\d+)(?:\/(release|hold))?$/))) {
      const batch = data.batches[Number(m[1])];
      if (req.method === 'GET' && !m[2]) {
        if (!can.quality_check && !can.manufacturing) return forbid();
        return batch ? send(200, { data: batch }) : send(404, { message: 'Not found.' });
      }
      if (req.method === 'POST' && m[2]) {
        return replay((capture = send) => {
          if (!can.quality_check) return capture(403, { message: 'Only a quality approver can release or hold a batch.' });
          if (!batch) return capture(404, { message: 'Not found.' });
          if (m[2] === 'hold') {
            // As the server does it: a held batch stays in the waiting list, now
            // with the newest reason (lead, 2026-12-19 14:07).
            if (!body.reason) return capture(422, { message: 'Give a reason to hold the batch.', errors: { reason: ['Give a reason to hold the batch.'] } });
            Object.assign(batch, { quality_state: 'held', reason: body.reason });
          } else {
            if (batch.quality_state !== 'held') return capture(422, { message: 'This batch was already decided.', errors: { lot: ['This batch was already decided.'] } });
            const results = body.results || [];
            if (batch.checks.some(c => !results.find(r => r.check_id === c.id))) return capture(422, { message: 'Complete every check.', errors: { results: ['Complete every check.'] } });
            if (results.some(r => !r.passed)) return capture(422, { message: 'A failed check cannot be released. Hold the batch instead.', errors: { results: ['A failed check cannot be released. Hold the batch instead.'] } });
            Object.assign(batch, { quality_state: 'released', reason: null });
          }
          return capture(200, { data: batch });
        });
      }
    }

    // ---- Procedures -------------------------------------------------------
    if (req.method === 'GET' && path === '/procedures') {
      if (!can.procedures) return forbid();
      const search = (q('filter[search]') || '').toLowerCase();
      return send(200, { data: data.procedures.filter(p => !search || p.title.toLowerCase().includes(search) || p.body_html.toLowerCase().includes(search)).map(({ body_html, attachments, ...rest }) => rest) });
    }
    if (req.method === 'GET' && (m = path.match(/^\/procedures\/(\d+)$/))) {
      if (!can.procedures) return forbid();
      const procedure = data.procedures.find(p => p.id === Number(m[1]));
      return procedure ? send(200, { data: procedure }) : send(404, { message: 'Not found.' });
    }

    return send(404, { message: 'Mock endpoint not implemented.' });
  });
  server.reset = () => { data = seed(); idempotent.clear(); shifts.clear(); };
  server.devices = devices;
  return server;
}

module.exports = { createMockServer, PASSWORD, USERS };

if (require.main === module) {
  const host = process.env.MOCK_HOST || '127.0.0.1';
  const port = Number(process.env.MOCK_PORT || 8787);
  createMockServer({ delay: Number(process.env.MOCK_DELAY || 0) }).listen(port, host, () => {
    console.log(`Synthetic DEKA on http://${host}:${port}${BASE}`);
    console.log(`Users: ${Object.keys(USERS).join(', ')}. Password: ${PASSWORD}`);
  });
}
