import { fireEvent, render, screen } from '@testing-library/react-native';

import RecordMoney from '@/app/(app)/gate/money';
import { setupI18n } from '@/i18n';

// Recording money at the gate, for oneself or for a guard without a smartphone (D-GF-16).
let mockAccess: Record<string, boolean> = {};
const mockWrite = jest.fn(async () => ({ data: { id: 1 } }));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), canGoBack: () => true } }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({
    api: { gateSecurityPeople: jest.fn(), gateWrite: mockWrite, gateCollectionPath: '/water-factory/gate/collections' },
    queue: { add: jest.fn() }, online: true, newKey: () => 'k-1', access: mockAccess, company: { id: 9, currency: 'GHS' },
  }),
  useServerQuery: (key: string[]) => ({ isPending: false, data: { data: { data: key[0] === 'gate-waiting'
    ? [{ id: 901, registration: 'GR 1187-25', driver_name: 'Kwame Asare', customer: null, product: { id: 601, name: 'Sachet water' }, quantity: '100', loaded_at: '2026-12-22T10:42:00Z', gate_driver_id: 61, payment_state: 'unpaid' }]
    : [{ id: 6, name: 'Kwesi Appiah' }, { id: 71, name: 'Kofi Mensah' }] } } }),
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => { mockWrite.mockClear(); });

// Why: the server decides; the phone only hides the field from a guard's own phone.
it('records only for oneself without the right', async () => {
  mockAccess = { gate_collections: true, gate_collections_for_others: false };
  await render(<RecordMoney />);
  expect(screen.queryByText('Money held by')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Amount'), '500');
  await fireEvent.press(screen.getByText('Save'));
  await screen.findByText('Saved.');
  expect(mockWrite).toHaveBeenCalledWith('/water-factory/gate/collections', expect.not.objectContaining({ collected_by_id: expect.anything() }), 'k-1');
});

// Why: a guard with no smartphone phones a supervisor, who records it for him (owner, D-GF-16).
it('records for a chosen guard, by id, with the right', async () => {
  mockAccess = { gate_collections: true, gate_collections_for_others: true };
  await render(<RecordMoney />);
  await fireEvent.press(screen.getByText('A guard'));
  await fireEvent.press(screen.getByText('Kofi Mensah'));
  await fireEvent.changeText(screen.getByLabelText('Amount'), '1200');
  await fireEvent.press(screen.getByText('Save for Kofi Mensah'));
  await screen.findByText('Saved.');
  expect(mockWrite).toHaveBeenCalledWith('/water-factory/gate/collections', expect.objectContaining({ amount: '1200', method: 'cash', collected_by_id: 71 }), 'k-1');
});

// Why: Mobile Money is taken for a load (lead, v1.25.14); the server refuses it without gate_load_id.
it('asks which load before saving Mobile Money, and sends it', async () => {
  mockAccess = { gate_collections: true };
  await render(<RecordMoney />);
  await fireEvent.changeText(screen.getByLabelText('Amount'), '130');
  await fireEvent.press(screen.getByText('Mobile money'));
  await fireEvent.changeText(screen.getByLabelText('Mobile money reference'), 'MM-1 (demo)');
  await fireEvent.press(screen.getByText('Save'));
  expect(screen.getByText('Choose the load this money is for.')).toBeTruthy();
  expect(mockWrite).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('GR 1187-25'));
  await fireEvent.press(screen.getByText('Save'));
  await screen.findByText('Saved.');
  expect(mockWrite).toHaveBeenCalledWith('/water-factory/gate/collections', expect.objectContaining({ method: 'mobile_money', gate_load_id: 901 }), 'k-1');
});
