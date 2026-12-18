import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import ShiftOutput from '@/app/(app)/shift/[id]';
import { setupI18n } from '@/i18n';
import type { ManufacturingOrder } from '@/lib/api';

// Protected decision "Offline writes" (widened for manufacturing): shift
// output waits on the phone, and the outbox key is the server's
// submission_key, so a replay returns the stored shift instead of a second one.

const mockAdd = jest.fn(async () => {});
const mockFlush = jest.fn(async () => {});
const mockBack = jest.fn();
let mockOnline = true;
let mockOrder: ManufacturingOrder;

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), push: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: '104' }),
}));
const mockInvalidate = jest.fn(async () => {});
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: mockInvalidate }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({ api: { orders: jest.fn(), shiftPath: '/water-factory/shifts' }, queue: { add: mockAdd, flush: mockFlush }, online: mockOnline, newKey: () => 'shift-key' }),
  useServerQuery: () => ({ isPending: false, error: null, data: { data: { data: [mockOrder] }, fromCache: false } }),
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => {
  jest.clearAllMocks();
  mockOnline = true;
  mockOrder = {
    id: 104, reference: 'MO/0104', product: { id: 601, name: 'Sachet water' }, quantity: 1200, quantity_done: 300, uom: 'bags',
    state: 'progress', scheduled_at: '2026-12-18T06:00:00Z', components: [{ product_id: 504, name: 'Film roll', uom: 'rolls', quantity: 24 }],
  };
});

it('offline: the shift is queued once, keyed by its submission_key, and not sent', async () => {
  mockOnline = false;
  await render(<ShiftOutput />);
  await fireEvent.changeText(screen.getByLabelText('Good bags'), '300');
  await fireEvent.changeText(screen.getByLabelText('Rejected bags'), '4');
  await fireEvent.press(screen.getByRole('button', { name: 'Save shift' }));
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(mockAdd).toHaveBeenCalledTimes(1);
  const [kind, item] = mockAdd.mock.calls[0] as unknown as [string, { method: string; path: string; key: string; body: Record<string, unknown> }];
  expect(kind).toBe('shift_production');
  expect(item).toMatchObject({ method: 'POST', path: '/water-factory/shifts', key: 'shift-key' });
  expect(item.body).toMatchObject({ submission_key: 'shift-key', manufacturing_order_id: 104, good_quantity: 300, rejected_quantity: 4 });
  expect(mockFlush).not.toHaveBeenCalled();
});

it('a finished order cannot take another shift', async () => {
  mockOrder = { ...mockOrder, state: 'done' };
  await render(<ShiftOutput />);
  expect(screen.getByText('This order is done. Choose another one.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Save shift' }));
  expect(mockAdd).not.toHaveBeenCalled();
});

// Review of 2026-12-18: an emptied field was sent as 0 good, and lists kept old progress.
it('asks for the good quantity when the field is empty', async () => {
  await render(<ShiftOutput />);
  await fireEvent.changeText(screen.getByLabelText('Good bags'), '');
  await fireEvent.press(screen.getByRole('button', { name: 'Save shift' }));
  expect(screen.getByText('Enter how many good bags were made, or 0.')).toBeTruthy();
  expect(mockAdd).not.toHaveBeenCalled();
});

it('online: sends at once and refreshes orders, batches and attention', async () => {
  await render(<ShiftOutput />);
  await fireEvent.changeText(screen.getByLabelText('Good bags'), '120');
  await fireEvent.press(screen.getByRole('button', { name: 'Save shift' }));
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(mockFlush).toHaveBeenCalledTimes(1);
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
});
