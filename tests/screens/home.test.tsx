import { render, screen } from '@testing-library/react-native';

import Home from '@/app/(app)/(tabs)/index';
import { setupI18n } from '@/i18n';
import type { TodayFigures } from '@/lib/api';

// Why: the server decides what a person may see (brief). A figure the server
// leaves out must not appear, not even as "GH₵ 0"; and a copy kept on the
// phone must say how old it is ("the last copy with its time").

let mockToday: TodayFigures;
let mockFromCache = false;

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/state/app', () => ({
  useApp: () => ({
    api: { today: jest.fn(), attention: jest.fn() },
    access: { owner_home: true },
    profile: { user: { name: 'Ama Owusu' }, companies: [{ id: 7, name: 'Northstar Logistics', currency: 'GHS' }] },
    company: { id: 7, name: 'Northstar Logistics', currency: 'GHS' },
    online: true, outbox: [], status: 'ready',
  }),
  useServerQuery: (key: string[]) => {
    const result = { isPending: false, isRefetching: false, error: null, refetch: jest.fn() };
    if (key[0] === 'today') {
      return { ...result, data: { data: { data: mockToday }, fromCache: mockFromCache, savedAt: '2026-12-18T07:42:00Z' } };
    }
    return { ...result, data: { data: { data: [{ id: 'approvals', type: 'approvals', label: 'Approvals waiting', count: 3 }] }, fromCache: false } };
  },
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => {
  mockFromCache = false;
  mockToday = { currency: 'GHS', as_of: '2026-12-18T09:35:00Z', sales: '24800.00', cash_in: '8200.00', cash_out: '3100.00', owed_to_you: '16450.00' };
});

it('shows the figures the server sent, in GH₵', async () => {
  await render(<Home />);
  expect(screen.getByText('Cash in')).toBeTruthy();
  expect(screen.getByText('Owed to you')).toBeTruthy();
  expect(screen.getByText(/16,450/)).toBeTruthy();
  expect(screen.getByText('Approvals waiting')).toBeTruthy();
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
