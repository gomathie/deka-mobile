import { pushMatchesCompany, routeForPush } from '../src/lib/push-route';

it('opens the waiting approval from an approval alert', () => {
  expect(routeForPush({ type: 'approval_waiting', approval_type: 'expense', id: '12' })).toBe('/approvals/expense/12');
});

it('opens the invoice from a payment alert', () => {
  expect(routeForPush({ type: 'payment_received', id: 48 })).toBe('/invoice/48');
});

it('never follows a link or an unknown screen from a push payload', () => {
  expect(routeForPush({ type: 'approval_waiting', approval_type: '../settings', id: 1 })).toBe('/approvals');
  expect(routeForPush({ type: 'payment_received', id: 'https://evil.example' })).toBe('/work/invoices');
  expect(routeForPush({ type: 'open_url', id: 1 })).toBe('/');
  expect(routeForPush(undefined)).toBe('/');
});

it("does not open another company's record", () => {
  expect(pushMatchesCompany({ company_id: 9 }, 7)).toBe(false);
  expect(pushMatchesCompany({ company_id: '7' }, 7)).toBe(true);
  expect(pushMatchesCompany({}, 7)).toBe(true);
});
