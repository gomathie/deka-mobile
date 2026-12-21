import { fireEvent, render, screen } from '@testing-library/react-native';

import Differences from '@/app/(app)/gate/differences';
import { setupI18n } from '@/i18n';

const mockDecide = jest.fn(async () => ({ data: {} }));
const open = { state: 'open', decided_by: null, decided_at: null, reason: null, charged_to: null };
const mockRows = [
  { id: 1102, kind: 'money_short', quantity: null, amount: '50.00', currency: 'GHS', date: '2026-12-20', source: 'Handover', person: { id: 6, name: 'Kwesi Appiah' }, after_closing: false, ...open },
  { id: 1103, kind: 'water_over', quantity: '4', amount: null, currency: null, date: '2026-12-19', source: 'Day close: floor count', person: null, after_closing: true, ...open },
  { id: 1104, kind: 'bags_short', quantity: '3', amount: null, currency: null, date: '2026-12-19', source: 'Bag check', person: null, after_closing: false, ...open, state: 'replaced' },
];
const mockPeople = [{ id: 6, name: 'Kwesi Appiah' }, { id: 72, name: 'Esi Owusu' }];
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), canGoBack: () => true } }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({ api: { differences: jest.fn(), differencePeople: jest.fn(), decideDifference: mockDecide }, online: true, newKey: () => 'k-1', access: {}, company: { id: 9, currency: 'GHS' } }),
  useServerQuery: (key: string[]) => ({ data: { data: { data: key[0] === 'gate-people' ? mockPeople : mockRows } } }),
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => mockDecide.mockClear());

const confirm = (name: string) => fireEvent.press(screen.getAllByRole('button', { name })[0]);

// Why: a surplus can only be written off, always with a reason (lead, 2026-12-21);
// it is decided once, so the phone asks once more.
it('writes off a surplus only with a reason, after asking once more', async () => {
  await render(<Differences />);
  await fireEvent.press(screen.getByText('Water over'));
  expect(screen.queryByText('Charge a person')).toBeNull();
  await fireEvent.press(screen.getByText('Write off'));
  await confirm('Write off');
  expect(mockDecide).not.toHaveBeenCalled();
  expect(screen.getByText('Say why.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Reason'), 'Counting error on the floor');
  await confirm('Write off');
  expect(mockDecide).toHaveBeenCalledWith(1103, { decision: 'write_off', reason: 'Counting error on the floor', charged_user_id: undefined }, 'k-1');
});

// Why: a money shortage suggests the holder (lead, GF-9); the manager may pick
// someone else from the server's list. A replaced row is never shown.
it('charges a shortage to the suggested person, with a reason', async () => {
  await render(<Differences />);
  expect(screen.queryByText('Bags short')).toBeNull();
  expect(screen.getByText('After closing')).toBeTruthy();
  await fireEvent.press(screen.getByText('Money short'));
  await fireEvent.press(screen.getByText('Charge a person'));
  await fireEvent.changeText(screen.getByLabelText('Reason'), 'Counted short at handover');
  await confirm('Charge Kwesi Appiah');
  expect(mockDecide).toHaveBeenCalledWith(1102, { decision: 'charge', reason: 'Counted short at handover', charged_user_id: 6 }, 'k-1');
  await screen.findByText('Charged to Kwesi Appiah.');
});
