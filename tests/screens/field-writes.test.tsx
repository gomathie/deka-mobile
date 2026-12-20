import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import Count from '@/app/(app)/count/[id]';
import TransferDetail from '@/app/(app)/transfer/[kind]/[id]';
import { setupI18n } from '@/i18n';
import type { StockQuantity, Transfer } from '@/lib/api';

// Protected decision "Offline writes": a stock count waits on the phone with
// its key; transfer validation is never kept for later.

const mockAdd = jest.fn(async () => {});
const mockFlush = jest.fn(async () => {});
const mockValidate = jest.fn();
const mockBack = jest.fn();
let mockOnline = true;
let mockParams: Record<string, string> = {};
const mockQuantity = {
  id: 55, quantity: 40, reserved_quantity: 0, counted_quantity: null, inventory_quantity_set: false, updated_at: '2026-12-18T06:00:00Z',
  product: { id: 501, name: 'Packing tape' }, location: { id: 8, name: 'Shelf A', full_name: 'WH/Stock/Shelf A' },
} as unknown as StockQuantity;
// The same product in the same place, another lot.
const mockOtherLot = { ...mockQuantity, id: 56, quantity: 12, lot: { id: 72, name: 'FILM-0072' } } as unknown as StockQuantity;
const mockTransfer: Transfer = {
  id: 14, name: 'WH/IN/0014', state: 'assigned', origin: 'PO0042', scheduled_at: '2026-12-18T09:00:00Z',
  partner: { id: 3, name: 'Harbor Supply' }, source_location: { id: 1, name: 'Vendors' }, destination_location: { id: 8, name: 'Stock' }, moves: [],
};

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), push: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn(async () => {}) }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({
    api: { quantities: jest.fn(), countPath: (id: number) => `/inventories/quantities/${id}`, transfer: jest.fn(), validate: mockValidate },
    queue: { add: mockAdd, flush: mockFlush }, online: mockOnline, newKey: () => 'write-key',
  }),
  useServerQuery: (key: string[]) => key[0] === 'quantities'
    ? { isPending: false, error: null, data: { data: { data: [mockQuantity, mockOtherLot] }, fromCache: false } }
    : { isPending: false, error: null, data: { data: { data: mockTransfer }, fromCache: false } },
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => { jest.clearAllMocks(); mockOnline = true; });

describe('stock count', () => {
  beforeEach(() => { mockParams = { id: '55', product: '501', uom: 'rolls' }; });

  it('offline: the count is queued with its key and nothing is sent', async () => {
    mockOnline = false;
    await render(<Count />);
    await fireEvent.changeText(screen.getByLabelText('Counted quantity'), '38');
    await fireEvent.press(screen.getByRole('button', { name: 'Save count' }));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(mockAdd).toHaveBeenCalledWith('stock_count', expect.objectContaining({
      method: 'PATCH', path: '/inventories/quantities/55', body: { counted_quantity: 38 }, key: 'write-key',
    }));
    expect(mockFlush).not.toHaveBeenCalled();
  });

  it('online: the same queued count is sent at once', async () => {
    await render(<Count />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save count' }));
    await waitFor(() => expect(mockFlush).toHaveBeenCalledTimes(1));
    expect(mockAdd).toHaveBeenCalledWith('stock_count', expect.objectContaining({ body: { counted_quantity: 40 } }));
  });
});

// Why: two lots in one place look the same. The count must go to the row the
// person opened, and say which lot it is (lead, 2026-12-20 04:28).
it('counts the lot that was opened, not the first row of the place', async () => {
  mockParams = { id: '56', product: '501', uom: 'rolls' };
  await render(<Count />);
  expect(screen.getByText('FILM-0072')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Save count' }));
  await waitFor(() => expect(mockAdd).toHaveBeenCalledWith('stock_count', expect.objectContaining({
    path: '/inventories/quantities/56', body: { counted_quantity: 12 }, label: 'Packing tape · FILM-0072 · 12',
  })));
});

describe('transfer validation', () => {
  beforeEach(() => { mockParams = { kind: 'receipts', id: '14' }; });

  it('refuses cleanly offline: nothing is sent and nothing is queued', async () => {
    mockOnline = false;
    await render(<TransferDetail />);
    expect(screen.getByText('A connection is needed to validate.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Validate' }));
    expect(mockValidate).not.toHaveBeenCalled();
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('online: validates once with its key', async () => {
    mockValidate.mockResolvedValueOnce({ data: mockTransfer });
    await render(<TransferDetail />);
    await fireEvent.press(screen.getByRole('button', { name: 'Validate' }));
    // Stock moves at once, so one tap is not enough (lead, 2026-12-19).
    expect(screen.getByText('Validate WH/IN/0014?')).toBeTruthy();
    expect(mockValidate).not.toHaveBeenCalled();
    await fireEvent.press(screen.getAllByRole('button', { name: 'Validate' })[0]);
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(mockValidate).toHaveBeenCalledTimes(1);
    expect(mockValidate).toHaveBeenCalledWith('receipts', 14, 'write-key');
  });
});
