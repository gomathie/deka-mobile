import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import RecordPayment from '@/app/(app)/pay/[id]';
import { setupI18n } from '@/i18n';
import type { Invoice } from '@/lib/api';

const mockPay = jest.fn();
const mockBack = jest.fn();
let mockOnline = true;
const mockInvoice = {
  id: 1048, name: 'INV/2026/0048', invoice_partner_display_name: 'Harbor Supply', state: 'posted', payment_state: 'partial',
  invoice_date: '2026-12-01', invoice_date_due: '2026-12-15', amount_total: '2450.0000', amount_residual: '1200.0000', currency: { id: 1, name: 'GHS' },
} as unknown as Invoice;

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), push: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: '1048' }),
}));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn(async () => {}) }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({ api: { pay: mockPay, invoice: jest.fn(), paymentJournals: jest.fn() }, online: mockOnline, newKey: () => 'pay-key', company: { id: 7, currency: 'GHS' } }),
  useServerQuery: (key: string[]) => key[0] === 'invoice'
    ? { isPending: false, error: null, data: { data: { data: mockInvoice }, fromCache: false } }
    : { isPending: false, error: null, data: { data: { data: [] } } },
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => { mockPay.mockReset(); mockBack.mockReset(); mockOnline = true; });

it('starts at the amount the server says is due and sends it once with its key', async () => {
  mockPay.mockResolvedValueOnce({ data: mockInvoice });
  await render(<RecordPayment />);
  expect(screen.getByLabelText('Amount received').props.value).toBe('1200');
  await fireEvent.press(screen.getByRole('button', { name: /^Record / }));
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(mockPay).toHaveBeenCalledTimes(1);
  expect(mockPay.mock.calls[0][0]).toBe(1048);
  expect(mockPay.mock.calls[0][1]).toMatchObject({ amount: '1200' });
  expect(mockPay.mock.calls[0][2]).toBe('pay-key');
});

// Protected decision "Offline writes": money is never kept for later.
it('refuses cleanly offline: nothing is sent and nothing is queued', async () => {
  mockOnline = false;
  await render(<RecordPayment />);
  expect(screen.getByText('A connection is needed to record a payment. Nothing is saved for later.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: /^Record / }));
  expect(mockPay).not.toHaveBeenCalled();
});
