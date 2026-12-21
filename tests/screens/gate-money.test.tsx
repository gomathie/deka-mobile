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
  useServerQuery: () => ({ data: { data: { data: [{ id: 6, name: 'Kwesi Appiah' }, { id: 71, name: 'Kofi Mensah' }] } } }),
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
