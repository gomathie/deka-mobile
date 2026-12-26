import { fireEvent, render, screen } from '@testing-library/react-native';

import Home from '@/app/(app)/(tabs)/index';
import { setupI18n } from '@/i18n';
import type { TodayFigures } from '@/lib/api';
import { RequestError, type Capabilities } from '@/lib/session';

// Why: the server decides what a person may see (brief). A figure the server
// leaves out must not appear, not even as "GH₵ 0"; and a copy kept on the
// phone must say how old it is ("the last copy with its time").

let mockToday: TodayFigures;
let mockFromCache = false;
let mockAccess: Capabilities = {};
let mockRefusal: RequestError | undefined;
const mockPush = jest.fn();

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { push: (href: string) => mockPush(href) } }));
jest.mock('@/state/app', () => ({
  useServerPages: () => ({ rows: [], total: 2, isPending: false, error: null }),
  useApp: () => ({
    api: { today: jest.fn(), attention: jest.fn(), approvals: jest.fn(), batches: jest.fn() },
    access: mockAccess,
    profile: { user: { name: 'Ama Owusu' }, companies: [{ id: 7, name: 'Northstar Logistics', currency: 'GHS' }] },
    company: { id: 7, name: 'Northstar Logistics', currency: 'GHS' },
    online: true, outbox: [], status: 'ready',
  }),
  useServerQuery: (key: string[]) => {
    const result = { isPending: false, isRefetching: false, error: null, refetch: jest.fn() };
    if (key[0] === 'today') {
      if (mockRefusal) return { ...result, error: mockRefusal };
      return { ...result, data: { data: { data: mockToday }, fromCache: mockFromCache, savedAt: '2026-12-18T07:42:00Z' } };
    }
    return { ...result, data: { data: { data: mockAttention }, fromCache: false } };
  },
}));

const mockAttention = [
  { id: 'purchase_orders_to_approve', type: 'approvals', label: 'Purchase orders to approve', count: 3 },
  { id: 'bank_lines_to_match', type: 'bank_lines_to_match', label: 'Bank lines to match', count: 4 },
];

beforeAll(() => { setupI18n('en'); });
beforeEach(() => {
  mockFromCache = false;
  mockRefusal = undefined;
  mockPush.mockReset();
  mockAccess = { owner_home: true, accounting: true, payments: true, expenses: true, approvals: true };
  mockToday = { currency: 'GHS', as_of: '2026-12-18T09:35:00Z', sales: '24800.00', cash_in: '8200.00', cash_out: '3100.00', owed_to_you: '16450.00' };
});

it('shows the figures the server sent, in GH₵', async () => {
  await render(<Home />);
  expect(screen.getByText('Cash in')).toBeTruthy();
  expect(screen.getByText('Owed to you')).toBeTruthy();
  expect(screen.getByText(/16,450/)).toBeTruthy();
  expect(screen.getByText('Purchase orders to approve')).toBeTruthy();
});

it('leaves out a figure the server did not send', async () => {
  mockToday = { currency: 'GHS', as_of: '2026-12-18T09:35:00Z', sales: '24800.00' };
  await render(<Home />);
  expect(screen.queryByText('Cash in')).toBeNull();
  expect(screen.queryByText('Cash out')).toBeNull();
  expect(screen.queryByText('Owed to you')).toBeNull();
});

it('says a saved copy is a saved copy, with its time', async () => {
  mockFromCache = true;
  await render(<Home />);
  expect(screen.getByText(/^Saved copy from /)).toBeTruthy();
  expect(screen.queryByText(/^Updated at /)).toBeNull();
});

// Lead, 2026-12-19: an id this version does not know shows the server's label and goes nowhere.
it('opens what it knows and only shows what it does not', async () => {
  await render(<Home />);
  await fireEvent.press(screen.getByRole('button', { name: 'Purchase orders to approve: 3' }));
  expect(mockPush).toHaveBeenCalledWith('/approvals');
  expect(screen.getByText('Bank lines to match')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Bank lines to match: 4' })).toBeNull();
});

it('shows someone without the Overview their work, not figures', async () => {
  mockAccess = { manufacturing: true, procedures: true, quality_check: true };
  await render(<Home />);
  expect(screen.getByText('Your work')).toBeTruthy();
  expect(screen.getByText('Procedures')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Batches waiting for a check: 2' })).toBeTruthy();
  expect(screen.queryByText("Today's sales")).toBeNull();
});

it('falls back to the work Home when the Overview was taken away', async () => {
  mockRefusal = new RequestError(403, 'This action is unauthorized.');
  await render(<Home />);
  expect(screen.getByText('Your work')).toBeTruthy();
  expect(screen.queryByText('Cash in')).toBeNull();
});

// Owner, 2026-12-26: Home is for seeing what is going on, Work and the + menu
// are for doing. Each block shows only when the server sends it, next to yesterday.
it('has no record buttons on the Overview', async () => {
  await render(<Home />);
  expect(screen.queryByText('Record payment')).toBeNull();
  expect(screen.queryByText('Record expense')).toBeNull();
});

it('leaves out the factory, gate and trips blocks the server did not send', async () => {
  await render(<Home />);
  expect(screen.queryByText('Water factory')).toBeNull();
  expect(screen.queryByText('Trips on the road')).toBeNull();
});

it('shows each block with yesterday next to today, and opens what waits', async () => {
  mockAccess = { ...mockAccess, quality_check: true, gate_sale: true };
  mockToday = {
    ...mockToday,
    yesterday: { sales: '21300.00', cash_in: '7600.00', cash_out: '2900.00' },
    factory: { produced: { today: '1240', yesterday: '1180' }, uom: 'Bag', stock: '3460', held_batches: 1 },
    gate: { sales: { today: '5600.00', yesterday: '4900.00' }, loads: { today: 14, yesterday: 11 }, waiting_invoice: 2, money_held: '1200.00' },
    trips: { on_road: 2, delivered: { today: 9, yesterday: 12 }, failed: { today: 1, yesterday: 0 }, vehicles_out: 3 },
  };
  await render(<Home />);
  expect(screen.getByText('Water factory')).toBeTruthy();
  expect(screen.getByText(/Yesterday GH₵\s?21,300/)).toBeTruthy();
  expect(screen.getByText('Trips on the road')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: /^Loads waiting for an invoice: 2/ }));
  expect(mockPush).toHaveBeenCalledWith('/gate/waiting');
  await fireEvent.press(screen.getByRole('button', { name: /^Batches held for a check: 1/ }));
  expect(mockPush).toHaveBeenCalledWith('/batches');
});
