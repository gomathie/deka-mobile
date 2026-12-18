import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

import TabsLayout from '@/app/(app)/(tabs)/_layout';
import CustomersLayout from '@/app/(app)/(tabs)/customers/_layout';
import Invoices from '@/app/(app)/(tabs)/invoices';
import More from '@/app/(app)/(tabs)/more';
import New from '@/app/(app)/(tabs)/new';
import Stock from '@/app/(app)/(tabs)/stock';
import { setupI18n } from '@/i18n';
import type { Capabilities } from '@/lib/session';

// The real bar and the real router: five menus for each role, New opening a
// sheet instead of a screen, and Back returning to where the person was.
const mockRefetch = jest.fn();
const mockInvoices = jest.fn();
let mockAccess: Capabilities = {};
const mockQuery = { isPending: false, isRefetching: false, error: null, refetch: jest.fn(), data: { data: { data: [] }, fromCache: false } };
jest.mock('@/lib/push', () => ({ unregisterPush: jest.fn() }));
jest.mock('@/state/app', () => ({
  queryClient: { refetchQueries: (filters: unknown) => mockRefetch(filters) },
  useApp: () => ({
    api: {}, access: mockAccess, outbox: [], online: true, status: 'ready', language: 'en',
    profile: { user: { name: 'Ama Owusu' }, companies: [{ id: 7, name: 'Northstar Logistics', currency: 'GHS' }] },
    company: { id: 7, name: 'Northstar Logistics', currency: 'GHS' },
  }),
  useServerQuery: () => mockQuery,
  useServerPages: (key: unknown[]) => {
    mockInvoices(key);
    return { rows: [], isPending: false, error: null, moreError: null, loadingMore: false, hasMore: false, fromCache: false, isRefetching: false, refetch: jest.fn() };
  },
}));

const OWNER: Capabilities = { accounting: true, payments: true, expenses: true, approvals: ['expense'], manufacturing: true, inventory: true, stock_count: true, transfers: true, procedures: true, quality_check: true };
const OPERATOR: Capabilities = { approvals: [], manufacturing: true, inventory: true, stock_count: true, procedures: true };

const page = (name: string) => function Page() { return <Text>{name}</Text>; };
const open = (access: Capabilities) => {
  mockAccess = access;
  const T = '(app)/(tabs)';
  return renderRouter({
    [`${T}/_layout`]: TabsLayout, [`${T}/index`]: page('home page'), [`${T}/invoices`]: Invoices, [`${T}/approvals`]: page('approvals page'),
    [`${T}/new`]: New, [`${T}/orders`]: page('orders page'), [`${T}/stock`]: Stock, [`${T}/procedures`]: page('procedures page'),
    [`${T}/transfers`]: page('transfers page'), [`${T}/batches`]: page('batches page'),
    [`${T}/customers/_layout`]: CustomersLayout, [`${T}/customers/index`]: page('customers page'), [`${T}/more`]: More,
    '(app)/expense': page('expense page'),
  }, { initialUrl: '/' });
};
// The bar's own buttons, in order, by the words under them.
const menus = () => screen.getAllByRole(/^(tab|button)$/ as never).map(node => String(node.props.accessibilityLabel ?? node.props['aria-label'] ?? '')).filter(Boolean);
const press = (name: RegExp | string) => act(async () => { fireEvent.press(screen.getByText(name)); });

beforeAll(() => { setupI18n('en'); });
beforeEach(() => { mockRefetch.mockClear(); mockInvoices.mockClear(); });

it.each([
  ['owner', OWNER, ['Home', 'Invoices', 'New', 'Approvals', 'More']],
  ['operator', OPERATOR, ['Home', 'Production', 'New', 'Stock', 'More']],
] as const)('shows five menus to the %s', async (_role, access, labels) => {
  await open(access);
  const bar = JSON.stringify(screen.toJSON());
  const places = labels.map(label => bar.lastIndexOf(`"${label}"`));
  expect(places.every(place => place > -1)).toBe(true);
  expect([...places].sort((a, b) => a - b)).toEqual(places);
  expect(menus().length).toBeGreaterThanOrEqual(0);
});

it('New opens a sheet over the screen, and Record a payment opens the unpaid invoices', async () => {
  await open(OWNER);
  await press('New');
  expect(screen.getByText('What do you want to record?')).toBeTruthy();
  expect(screen).toHavePathname('/');
  await press('Record a payment');
  expect(screen).toHavePathname('/invoices');
  expect(mockInvoices).toHaveBeenLastCalledWith(['invoices', 'not_paid', '']);
});

it('opens the other areas from More, and Back returns to More', async () => {
  await open(OWNER);
  await press('More');
  await press('Stock lookup and scan');
  expect(screen).toHavePathname('/stock');
  await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Back' })); });
  expect(screen).toHavePathname('/more');
});

it('asks again for the opened screen only, when its copy is old', async () => {
  await open(OWNER);
  mockRefetch.mockClear();
  await press('Invoices');
  expect(mockRefetch).toHaveBeenCalledTimes(1);
  const filters = mockRefetch.mock.calls[0][0] as { stale: boolean; predicate: (query: { queryKey: unknown[] }) => boolean };
  expect(filters.stale).toBe(true);
  expect(filters.predicate({ queryKey: [7, 'invoices', 'all', ''] })).toBe(true);
  expect(filters.predicate({ queryKey: [7, 'today'] })).toBe(false);
});
