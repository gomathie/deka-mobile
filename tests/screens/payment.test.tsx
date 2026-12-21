import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import RecordPayment from '@/app/(app)/pay/[id]';
import { setupI18n } from '@/i18n';
import { en } from '@/i18n/en';
import type { Invoice, PaymentOptions } from '@/lib/api';
import { RequestError } from '@/lib/session';

const mockPay = jest.fn();
const mockRefresh = jest.fn(async () => {});
const mockBack = jest.fn();
let mockOnline = true;
let mockKeys = 0;
let mockInvoice = {
  id: 1048, name: 'INV/2026/0048', invoice_partner_display_name: 'Harbor Supply', state: 'posted', payment_state: 'partial',
  invoice_date: '2026-12-01', invoice_date_due: '2026-12-15', amount_total: '2450.0000', amount_residual: '1200.0000', currency: { id: 1, name: 'GHS' },
} as unknown as Invoice;
const mockFirstInvoice = mockInvoice;
const mockWays: PaymentOptions = {
  journals: [{ id: 1, name: 'Cash', type: 'cash' }, { id: 2, name: 'Bank: Ecobank', type: 'bank' }],
  default_journal_id: 2, amount_due: '1200.0000', currency: 'GHS',
};
let mockOptions: { isPending: boolean; error: unknown; data?: unknown };

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), push: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: '1048' }),
}));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: mockRefresh }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({ api: { pay: mockPay, invoice: jest.fn(), paymentOptions: jest.fn() }, online: mockOnline, newKey: () => `pay-key-${++mockKeys}`, company: { id: 7, currency: 'GHS' } }),
  useServerQuery: (key: string[]) => key[0] === 'invoice'
    ? { isPending: false, error: null, data: { data: { data: mockInvoice }, fromCache: false } }
    : mockOptions,
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => {
  mockPay.mockReset(); mockRefresh.mockClear(); mockInvoice = mockFirstInvoice; mockBack.mockReset(); mockOnline = true; mockKeys = 0;
  mockOptions = { isPending: false, error: null, data: { data: { data: mockWays } } };
});

const record = () => fireEvent.press(screen.getByRole('button', { name: /^Record / }));

it('starts at the amount due, shows the server default account and sends both once with its key', async () => {
  mockPay.mockResolvedValueOnce({ data: mockInvoice });
  await render(<RecordPayment />);
  expect(screen.getByLabelText('Amount received').props.value).toBe('1200');
  expect(screen.getByLabelText('Paid into: Bank: Ecobank')).toBeTruthy();
  await record();
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(mockPay).toHaveBeenCalledTimes(1);
  expect(mockPay.mock.calls[0][0]).toBe(1048);
  expect(mockPay.mock.calls[0][1]).toMatchObject({ amount: '1200', journal_id: 2 });
  expect(mockPay.mock.calls[0][2]).toBe('pay-key-1');
});

// Protected decision "Offline writes": money is never kept for later.
it('refuses cleanly offline: nothing is sent and nothing is queued', async () => {
  mockOnline = false;
  await render(<RecordPayment />);
  expect(screen.getByText('A connection is needed to record a payment. Nothing is saved for later.')).toBeTruthy();
  await record();
  expect(mockPay).not.toHaveBeenCalled();
});

// Lead, 14:40: without payment options (route not there yet, or refused),
// Paid into is hidden and the server chooses.
it('hides Paid into when the payment options do not load, and lets the server choose', async () => {
  mockOptions = { isPending: false, error: new RequestError(404, 'Not found.'), data: undefined };
  mockPay.mockResolvedValueOnce({ data: mockInvoice });
  await render(<RecordPayment />);
  expect(screen.queryByLabelText(/^Paid into/)).toBeNull();
  await record();
  await waitFor(() => expect(mockPay).toHaveBeenCalledTimes(1));
  expect(mockPay.mock.calls[0][1].journal_id).toBeUndefined();
});

// A refused payment was not made; the corrected one needs its own key, or
// the server would refuse it as a reused key with a different body.
it('sends a corrected payment under a new key after a refusal', async () => {
  mockPay
    .mockRejectedValueOnce(new RequestError(422, 'The amount is not valid.', { amount: ['The amount is not valid.'] }))
    .mockResolvedValueOnce({ data: mockInvoice });
  await render(<RecordPayment />);
  await record();
  expect(await screen.findByText('The amount is not valid.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Amount received'), '1000');
  await record();
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(mockPay).toHaveBeenCalledTimes(2);
  expect(mockPay.mock.calls[1][1]).toMatchObject({ amount: '1000' });
  expect(mockPay.mock.calls[1][2]).not.toBe(mockPay.mock.calls[0][2]);
});

// The server accepts more than is due and keeps the rest as the customer's
// credit (lead, 2026-12-19), so the app says so and does not stand in the way.
it('says what happens to an overpayment, and still sends it', async () => {
  mockPay.mockResolvedValueOnce({ data: mockInvoice });
  await render(<RecordPayment />);
  expect(screen.queryByText(en.payment.over)).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Amount received'), '1500');
  expect(screen.getByText(en.payment.over)).toBeTruthy();
  await record();
  await waitFor(() => expect(mockPay).toHaveBeenCalledTimes(1));
  expect(mockPay.mock.calls[0][1]).toMatchObject({ amount: '1500' });
});

// The answer was lost: the server may have booked it. The same key makes
// the second tap return the first result instead of paying twice.
it('keeps the same key after a lost answer', async () => {
  mockPay.mockRejectedValueOnce(new TypeError('Network request failed')).mockResolvedValueOnce({ data: mockInvoice });
  await render(<RecordPayment />);
  await record();
  await waitFor(() => expect(mockPay).toHaveBeenCalledTimes(1));
  await record();
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(mockPay.mock.calls[1][2]).toBe(mockPay.mock.calls[0][2]);
});

// The lost payment was booked, so the figures moved before the second tap:
// nothing due any more, another usual account. The server compares the repeat
// with the first request, so it must still be the same one (lead, 2026-12-20).
it('repeats a lost payment exactly, even when the figures have changed since', async () => {
  mockPay
    .mockImplementationOnce(async () => {
      mockInvoice = { ...mockFirstInvoice, amount_residual: '0.0000', payment_state: 'paid' };
      mockOptions = { isPending: false, error: null, data: { data: { data: { ...mockWays, default_journal_id: 1 } } } };
      throw new TypeError('Network request failed');
    })
    .mockResolvedValueOnce({ data: mockInvoice });
  await render(<RecordPayment />);
  await record();
  expect(await screen.findByText(en.common.noConnection)).toBeTruthy();
  // Someone who leaves now must find the new amount due, not the old one.
  expect(mockRefresh).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(en.payment.over)).toBeNull();
  await record();
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(mockPay.mock.calls[1]).toEqual(mockPay.mock.calls[0]);
});

it('keeps the server choosing the account when it chose the first time', async () => {
  mockOptions = { isPending: true, error: null };
  mockPay
    .mockImplementationOnce(async () => {
      mockOptions = { isPending: false, error: null, data: { data: { data: mockWays } } };
      throw new TypeError('Network request failed');
    })
    .mockResolvedValueOnce({ data: mockInvoice });
  await render(<RecordPayment />);
  await record();
  await screen.findByText(en.common.noConnection);
  await record();
  await waitFor(() => expect(mockPay).toHaveBeenCalledTimes(2));
  expect(mockPay.mock.calls[1]).toEqual(mockPay.mock.calls[0]);
});
