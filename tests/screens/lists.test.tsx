import { render, screen } from '@testing-library/react-native';

import Batches from '@/app/(app)/(tabs)/batches';
import Orders from '@/app/(app)/(tabs)/orders';
import ProductStock from '@/app/(app)/product/[id]';
import { ProgressBar } from '@/components/progress-bar';
import { setupI18n } from '@/i18n';

// What the lists say with the server's own figures and words.
let mockRows: unknown[] = [];
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: '501' }),
}));
jest.mock('@/hooks/use-list-back', () => ({ useListBack: () => 'Back' }));
jest.mock('@/state/app', () => {
  const result = { isPending: false, isRefetching: false, error: null, refetch: jest.fn() };
  return {
    useApp: () => ({ api: { product: jest.fn(), quantities: jest.fn() }, access: {}, company: { id: 7, currency: 'GHS' } }),
    useServerPages: () => ({ ...result, rows: mockRows, moreError: null, loadingMore: false, hasMore: false, fromCache: false }),
    useServerQuery: (key: string[]) => ({
      ...result, data: { data: { data: key[0] === 'product' ? { id: 501, name: 'Packing tape', uom: { name: 'rolls' } } : mockRows }, fromCache: false },
    }),
  };
});

beforeAll(() => { setupI18n('en'); });

// Why: a batch someone stopped stays in the waiting list beside those nobody
// checked; without the reason they look the same (lead, 2026-12-19 14:07).
it('tells a batch on hold from one nobody has checked', async () => {
  const lot = (id: number) => ({ id, name: `LOT-${id}`, product: 'Sachet water' });
  mockRows = [
    { lot: lot(204), quality_state: 'held', reason: 'Seal leaks on two bags' },
    { lot: lot(205), quality_state: 'held', reason: null },
    { lot: lot(206), quality_state: 'held' },
  ];
  await render(<Batches />);
  expect(screen.getByText('LOT-206')).toBeTruthy();
  expect(screen.getAllByText(/^Held/)).toHaveLength(1);
  // Read aloud too, not only shown.
  expect(screen.getByRole('button', { name: /LOT-204.*Held: Seal leaks on two bags/ })).toBeTruthy();
});

// Why: the phone never subtracts. 41 is not 48 - 6: the figure must be the server's (lead, 2026-12-20).
it("shows the server's available quantity, and leaves it out when it is not sent", async () => {
  const row = { id: 1, quantity: 48, reserved_quantity: 6, counted_quantity: null, inventory_quantity_set: false, updated_at: '2026-12-18T06:00:00Z', location: { id: 1, name: 'Shelf A' } };
  mockRows = [{ ...row, available_quantity: 41 }];
  const view = await render(<ProductStock />);
  expect(screen.getByText('6 reserved\n41 available')).toBeTruthy();
  await view.unmount();
  mockRows = [row];
  await render(<ProductStock />);
  expect(screen.getByText('6 reserved')).toBeTruthy();
});

// Why: without the lot, two rows of one place look the same and the wrong one is counted.
it('names the lot of each row in a place', async () => {
  const row = { quantity: 5, reserved_quantity: 0, counted_quantity: null, inventory_quantity_set: false, updated_at: '2026-12-18T06:00:00Z', location: { id: 1, name: 'Shelf A' } };
  mockRows = [{ ...row, id: 1, lot: { id: 71, name: 'FILM-0071' } }, { ...row, id: 2, lot: { id: 72, name: 'FILM-0072' } }, { ...row, id: 3, lot: null }];
  await render(<ProductStock />);
  expect(screen.getByText(/^Lot: FILM-0071\sUpdated/)).toBeTruthy();
  expect(screen.getByText(/^Lot: FILM-0072\sUpdated/)).toBeTruthy();
  expect(screen.getByText(/^Updated/)).toBeTruthy();
});

// Why: the state says whether an order is finished, not the bar (lead, 2026-12-20).
it('keeps an order in progress when more than planned was made', async () => {
  mockRows = [{ id: 104, reference: 'MO/0104', product: { id: 601, name: 'Sachet water' }, quantity: 1200, quantity_done: 1260, uom: 'bags', state: 'progress', scheduled_at: '2026-12-18T06:00:00Z' }];
  await render(<Orders />);
  expect(screen.getByText('1,260')).toBeTruthy();
  expect(screen.getAllByText('In progress')).toHaveLength(2);
});

// Why: the server sends null for a product it cannot give; one such order must not stop the whole screen.
it('lists an order without a product by its number', async () => {
  const order = { product: null, quantity: 10, quantity_done: 4, uom: null, scheduled_at: '2026-12-18T06:00:00Z' };
  mockRows = [{ ...order, id: 105, reference: 'MO/0105', state: 'progress' }, { ...order, id: 106, reference: 'MO/0106', state: 'confirmed' }];
  await render(<Orders />);
  expect(screen.getByText('MO/0105')).toBeTruthy();
  expect(screen.getByText('MO/0106')).toBeTruthy();
});

it('never draws a bar past its end', async () => {
  const view = await render(<ProgressBar progress={105} />);
  const track = view.toJSON() as unknown as { children: { props: { style: { width: string } } }[] };
  expect(track.children[0].props.style.width).toBe('100%');
});

// Why: unfinished orders from earlier days are listed too, so the day must
// show, or yesterday's order reads as planned for today (lead, 2026-12-21).
it('names the day of an order planned before today', async () => {
  mockRows = [{ id: 102, reference: 'MO/0102', product: { id: 602, name: 'Bottled water' }, quantity: 300, quantity_done: 180, uom: 'packs', state: 'confirmed', scheduled_at: '2026-12-18T14:00:00Z' }];
  await render(<Orders />);
  expect(screen.getByText(/^MO\/0102 · Planned for Dec 18, /)).toBeTruthy();
  expect(screen.queryByText('Done')).toBeNull();
});
