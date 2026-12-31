import { fireEvent, render, screen } from '@testing-library/react-native';

import GateSale from '@/app/(app)/gate/sell';
import Handover from '@/app/(app)/gate/handover';
import WaitingForInvoice from '@/app/(app)/gate/waiting';
import { setupI18n } from '@/i18n';

let mockOnline = true;
const mockHandover = jest.fn(async () => ({ data: { id: 1, recorded: '1500.00', counted: '1450.00', difference: '50.00' } }));
const mockInvoiceLoad = jest.fn(async () => ({ data: { id: 901, invoice: { id: 4501, name: 'INV-260901' }, payment: 'paid' }, warnings: [] }));
const waiting = [
  { id: 901, registration: 'GR 1187-25', driver_name: 'Kwame Asare', customer: null, product: { id: 601, name: 'Sachet water' }, quantity: '100.00', gate_driver_id: 61, loaded_at: '2026-12-20T10:42:00Z', payment_state: 'with_security' },
];
const held = [
  { id: 951, amount: '1200.00', currency: 'GHS', method: 'cash', collected_at: '2026-12-21T10:40:00Z', state: 'held', source: 'own_phone', collected_by: { id: 6, name: 'Kwesi Appiah' } },
  { id: 954, amount: '300.00', currency: 'GHS', method: 'cash', collected_at: '2026-12-21T11:00:00Z', state: 'held', source: 'reported_by_phone', collected_by: { id: 6, name: 'Kwesi Appiah' } },
];
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), canGoBack: () => true } }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({
    api: { handover: mockHandover, heldCollections: jest.fn(), gateFormOptions: jest.fn(), gateQuote: jest.fn(), gateCustomers: jest.fn(), gateVehicles: jest.fn(), gateDrivers: jest.fn(), gateSell: jest.fn(), waitingLoads: jest.fn(), invoiceLoad: mockInvoiceLoad },
    online: mockOnline, newKey: () => 'k-1', access: {}, company: { id: 9, currency: 'GHS' },
  }),
  useServerQuery: (key: string[]) => ({
    data: { data: { data: key[0] === 'gate-waiting' ? waiting : key[0] === 'gate-quote' ? { price_unit: '13.00', total: '1300.00', may_be_on_credit: false } : key[0] === 'gate-held' ? held : key[0] === 'gate-options' ? { products: [{ id: 601, name: 'Sachet water' }], journals: [{ id: 21, name: 'Gate cash box', type: 'cash' }] } : [] } },
  }),
}));

beforeAll(() => { setupI18n('en'); });

// Why: the money becomes the company's only when the office accepts it (A-GF-4);
// the difference is the server's figure, never the phone's.
it("accepts a guard's money and shows the server's difference", async () => {
  await render(<Handover />);
  await fireEvent.press(screen.getByText('Kwesi Appiah'));
  expect(screen.getByText('Some of it was reported by phone: check the amount with Kwesi Appiah.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Counted'), '1450');
  await fireEvent.press(screen.getByText('Accept from Kwesi Appiah'));
  await screen.findByText('Handed over');
  expect(mockHandover).toHaveBeenCalledWith({ collection_ids: [951, 954], counted: '1450', journal_id: 21 }, 'k-1');
  expect(screen.getByText('The difference goes on the manager\'s list.')).toBeTruthy();
});

// Why: a sale makes an invoice and a payment: never offline (protected decision).
it('refuses a gate sale without a connection', async () => {
  mockOnline = false;
  await render(<GateSale />);
  expect(screen.getByText('A sale needs a connection: it makes an invoice and a payment.')).toBeTruthy();
  mockOnline = true;
});

// Why: a load without invoice is invoiced later from its own order (plan 13
// GF-6); the total is DEKA's, and security's money pays it only after handover.
it('makes the invoice for a load that left without one', async () => {
  await render(<WaitingForInvoice />);
  await fireEvent.press(screen.getByText('Walk-in'));
  expect(screen.getAllByText('From DEKA')).toHaveLength(2);
  expect(screen.getByText(/It pays the invoice when the office accepts it at handover/)).toBeTruthy();
  // Security's money pays it: the office chooses no payment (lead, §8a).
  expect(screen.queryByText('Cash')).toBeNull();
  await fireEvent.press(screen.getByText('Make invoice'));
  await screen.findByText('Invoice INV-260901 made.');
  expect(mockInvoiceLoad).toHaveBeenCalledWith(901, {}, 'k-1');
});

// Owner, 2026-12-31: the buyer comes first and fills his usual driver; an
// empty buyer says the driver buys on his own account (dekaerp v1.25.25).
it('asks for the buyer before the driver and says who buys when it is empty', async () => {
  await render(<GateSale />);
  const labels = screen.getAllByText(/^(Driver|Buyer)$/).map(node => node.props.children);
  expect(labels).toEqual(['Buyer', 'Driver']);
  expect(screen.getByText('Leave empty and the driver is the buyer, with his own account. No driver: a walk-in sale.')).toBeTruthy();
});

// Lead, 2026-12-31: until the release, a seller without the load right gets
// 404 on the drivers search. The sale still takes a typed driver name: no
// rows come back, and the name is saved as a new driver with the sale.
it('takes a typed driver name when the drivers search finds nothing', async () => {
  await render(<GateSale />);
  await fireEvent.changeText(screen.getByLabelText('Driver'), 'Ama Owusu');
  expect(screen.getByText('Ama Owusu is new: saved as a driver with this load.')).toBeTruthy();
  expect(screen.getByLabelText('Phone (if he gives it)')).toBeTruthy();
});
