import { fireEvent, render, screen } from '@testing-library/react-native';

import GateSale from '@/app/(app)/gate/sell';
import Handover from '@/app/(app)/gate/handover';
import { setupI18n } from '@/i18n';

let mockOnline = true;
const mockHandover = jest.fn(async () => ({ data: { id: 1, expected_amount: '1500.00', counted_amount: '1450.00', difference: '-50.00', currency: 'GHS' } }));
const held = [
  { id: 951, amount: '1200.00', currency: 'GHS', method: 'cash', collected_at: '2026-12-21T10:40:00Z', state: 'held', source: 'own_phone', collected_by: { id: 6, name: 'Kwesi Appiah' } },
  { id: 954, amount: '300.00', currency: 'GHS', method: 'cash', collected_at: '2026-12-21T11:00:00Z', state: 'held', source: 'reported_by_phone', collected_by: { id: 6, name: 'Kwesi Appiah' } },
];
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), canGoBack: () => true } }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({
    api: { handover: mockHandover, heldCollections: jest.fn(), gateFormOptions: jest.fn(), gateQuote: jest.fn(), gateCustomers: jest.fn(), gateVehicles: jest.fn(), gateDrivers: jest.fn(), gateSell: jest.fn() },
    online: mockOnline, newKey: () => 'k-1', access: {}, company: { id: 9, currency: 'GHS' },
  }),
  useServerQuery: (key: string[]) => ({
    data: { data: { data: key[0] === 'gate-held' ? held : key[0] === 'gate-options' ? { products: [{ id: 601, name: 'Sachet water' }] } : [] } },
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
  expect(mockHandover).toHaveBeenCalledWith({ collection_ids: [951, 954], counted_amount: '1450' }, 'k-1');
  expect(screen.getByText('The difference goes on the manager\'s list.')).toBeTruthy();
});

// Why: a sale makes an invoice and a payment: never offline (protected decision).
it('refuses a gate sale without a connection', async () => {
  mockOnline = false;
  await render(<GateSale />);
  expect(screen.getByText('A sale needs a connection: it makes an invoice and a payment.')).toBeTruthy();
  mockOnline = true;
});
