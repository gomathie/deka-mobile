import { render, screen } from '@testing-library/react-native';

import InvoiceDetail from '@/app/(app)/invoice/[id]';
import { setupI18n } from '@/i18n';
import type { Invoice } from '@/lib/api';

const line = (id: number, display_type: string, name: string, extra: object = {}) =>
  ({ id, display_type, name, quantity: '0.00', price_unit: '0.0000', discount: '0.00', price_subtotal: '0.0000', price_total: '0.0000', product: null, uom: null, ...extra });

const mockInvoice = {
  id: 1048, name: 'INV/2026/0048', invoice_partner_display_name: 'Oak Street Market', state: 'posted', payment_state: 'not_paid',
  invoice_date: '2026-11-18', invoice_date_due: '2026-12-17', amount_total: '2450.0000', amount_residual: '2450.0000', currency: { id: 1, name: 'GHS' },
  invoice_lines: [
    line(7, 'line_section', 'Goods'),
    line(1, 'product', 'Shipping box, large', { quantity: '40.00', price_unit: '12.5000', discount: '10.00', price_total: '450.0000', product: { id: 502, name: 'Shipping box, large' }, uom: { name: 'units' } }),
    line(8, 'line_note', 'Delivered to the main gate.'),
    line(5, 'tax', 'VAT 15%', { price_total: '300.0000' }),
    line(6, 'payment_term', 'Balance due'),
  ],
} as unknown as Invoice;
let mockShown = mockInvoice;

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), canGoBack: () => true }, useLocalSearchParams: () => ({ id: '1048' }) }));
jest.mock('@/lib/invoice-pdf', () => ({ viewPdf: jest.fn(), sharePdf: jest.fn() }));
jest.mock('@/state/app', () => ({
  useApp: () => ({ api: { invoice: jest.fn(), invoicePdf: jest.fn() }, access: { payments: true }, online: true, company: { id: 7, currency: 'GHS', timezone: 'Africa/Accra' } }),
  useServerQuery: () => ({ isPending: false, error: null, data: { data: { data: mockShown }, fromCache: false } }),
}));

beforeAll(() => { setupI18n('en'); });

// Lead, 14:40: product lines under the person's own headings and notes;
// the tax and payment-term lines the server adds are never shown.
it('shows goods under their heading with the discount, and hides the balancing lines', async () => {
  await render(<InvoiceDetail />);
  expect(screen.getByText('Goods')).toBeTruthy();
  expect(screen.getByText('Shipping box, large')).toBeTruthy();
  expect(screen.getByText(/40 units × GH₵\s12\.50 · 10% off/)).toBeTruthy();
  expect(screen.getByText('Delivered to the main gate.')).toBeTruthy();
  expect(screen.queryByText('VAT 15%')).toBeNull();
  expect(screen.queryByText('Balance due')).toBeNull();
});

it('marks an unpaid invoice past its due date as overdue', async () => {
  await render(<InvoiceDetail />);
  expect(screen.getByText('Overdue')).toBeTruthy();
});

// Why: production names the lines `invoiceLines`, the resource's own name
// (company 10, 2026-12-21); the stand-in and the first answers said `invoice_lines`.
it('shows the lines under either name', async () => {
  const { invoice_lines: lines, ...rest } = mockInvoice;
  mockShown = { ...rest, invoiceLines: lines } as Invoice;
  await render(<InvoiceDetail />);
  expect(screen.getByText('Shipping box, large')).toBeTruthy();
  mockShown = mockInvoice;
});
