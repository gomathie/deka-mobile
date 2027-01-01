import { pushMatchesCompany, routeForPush } from '../src/lib/push-route';

// Lead, 2026-12-31: data is `{type, id}`, id the record id as a string.
it('opens the trip and the booking an alert names', () => {
  expect(routeForPush({ type: 'trip', id: '31' })).toBe('/trip/31');
  expect(routeForPush({ type: 'booking', id: '7' })).toBe('/booking/7');
});

it('opens the approvals list, or the approval when its kind is known', () => {
  expect(routeForPush({ type: 'approval', id: '12' })).toBe('/approvals');
  expect(routeForPush({ type: 'approval', approval_type: 'expense', id: '12' })).toBe('/approvals/expense/12');
});

// The payment alert's id is the paid invoice's (lead, dekaerp 28a15d5ae).
it('opens the paid invoice from a payment alert', () => {
  expect(routeForPush({ type: 'payment', id: '48' })).toBe('/invoice/48');
  expect(routeForPush({ type: 'payment', id: 'x' })).toBe('/invoices');
});

it('never follows a link or an unknown screen from a push payload', () => {
  expect(routeForPush({ type: 'approval', approval_type: '../settings', id: '1' })).toBe('/approvals');
  expect(routeForPush({ type: 'trip', id: 'https://evil.example' })).toBe('/trips');
  expect(routeForPush({ type: 'booking', id: '7/../../settings' })).toBe('/bookings');
  expect(routeForPush({ type: 'open_url', id: '1' })).toBe('/');
  expect(routeForPush(undefined)).toBe('/');
});

it("does not open another company's record", () => {
  expect(pushMatchesCompany({ company_id: 9 }, 7)).toBe(false);
  expect(pushMatchesCompany({ company_id: '7' }, 7)).toBe(true);
  expect(pushMatchesCompany({}, 7)).toBe(true);
});
