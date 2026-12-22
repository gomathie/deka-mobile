import { fireEvent, render, screen } from '@testing-library/react-native';

import DraftSale from '@/app/(app)/sale';
import { setupI18n } from '@/i18n';
import { newActions } from '@/lib/areas';
import { draftEstimate, quantityValue } from '@/lib/sale';

const mockWrite = jest.fn(async () => ({ data: { id: 9101 } }));
const mockAdd = jest.fn(async () => undefined);
let mockOnline = true;
const options = {
  currency: 'GHS', payment_terms: [{ id: 1, name: 'Immediate payment' }], default_payment_term_id: 1,
  customers: [{ id: 81, name: 'Example Mini Mart' }, { id: 82, name: 'Sample Cold Store' }],
  products: [{ id: 601, name: 'Sachet water (bag)', uom: 'bags', price_unit: '6.00' }],
};

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), canGoBack: () => true } }));
jest.mock('@/state/app', () => ({
  useApp: () => ({ api: { salesOptions: jest.fn(), gateWrite: mockWrite, draftSalePath: '/sales/orders' }, queue: { add: mockAdd }, online: mockOnline, newKey: () => 'k-1' }),
  useServerQuery: () => ({ isPending: false, data: { data: { data: options } } }),
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => { mockWrite.mockClear(); mockAdd.mockClear(); mockOnline = true; });

async function fill() {
  await fireEvent.changeText(screen.getByLabelText('Customer'), 'mini');
  await fireEvent.press(screen.getByText('Example Mini Mart'));
  await fireEvent.press(screen.getByLabelText('Product 1: Choose'));
  await fireEvent.press(screen.getByText('Sachet water (bag)'));
  await fireEvent.changeText(screen.getByLabelText('Quantity 1'), '40');
}

// Why: draft sales are on the offline list (protected decision "Offline writes",
// plan MA-A4): without a connection the quotation waits with its key, no prices sent.
it('keeps a quotation in the outbox when offline, without prices', async () => {
  mockOnline = false;
  await render(<DraftSale />);
  await fill();
  expect(screen.getByText(/^About .*240.*DEKA sets the final price\.$/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Save the quotation'));
  expect(mockWrite).not.toHaveBeenCalled();
  expect(mockAdd).toHaveBeenCalledWith('draft_sale', expect.objectContaining({
    path: '/sales/orders', key: 'k-1',
    body: expect.objectContaining({ partner_id: 81, payment_term_id: 1, lines: [{ product_id: 601, product_qty: '40' }] }),
  }));
});

// Why: the phone stops a quotation with no customer or no product before it can wait offline.
it('asks for the customer and a product', async () => {
  await render(<DraftSale />);
  await fireEvent.press(screen.getByText('Save the quotation'));
  expect(screen.getByText('Choose the customer.')).toBeTruthy();
  expect(screen.getByText('Add at least one product.')).toBeTruthy();
  expect(mockWrite).not.toHaveBeenCalled();
});

// Why: the estimate is only a guide and shows nothing rather than a wrong total.
it('works out a guide total only when every line is complete', () => {
  expect(quantityValue('1 000,5')).toBe('1000.5');
  expect(quantityValue('0')).toBeNull();
  expect(draftEstimate([{ product: '601', quantity: '2' }], options.products)).toBe('12.00');
  expect(draftEstimate([{ product: '601', quantity: '' }], options.products)).toBeNull();
  expect(newActions({ sales: true }).map(a => a.key)).toEqual(['quotation']);
});
