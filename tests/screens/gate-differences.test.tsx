import { fireEvent, render, screen } from '@testing-library/react-native';

import Differences from '@/app/(app)/gate/differences';
import { setupI18n } from '@/i18n';

const mockDecide = jest.fn(async () => ({ data: {} }));
const mockRows = [
  { id: 1102, kind: 'money_short', quantity: null, uom: null, amount: '50.00', currency: 'GHS', date: '2026-12-20', source: 'Handover', person: { id: 6, name: 'Kwesi Appiah' }, after_closing: false, state: 'open' },
  { id: 1103, kind: 'water_over', quantity: '4', uom: 'bags', amount: null, currency: null, date: '2026-12-19', source: 'Day close: floor count', person: null, after_closing: true, state: 'open' },
];
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), canGoBack: () => true } }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({ api: { differences: jest.fn(), decideDifference: mockDecide }, online: true, newKey: () => 'k-1', access: {}, company: { id: 9, currency: 'GHS' } }),
  useServerQuery: () => ({ data: { data: { data: mockRows } } }),
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => mockDecide.mockClear());

// Why: a write-off is final and needs a reason (plan 13 §6.7); the phone asks once more.
it('writes off only with a reason, after asking once more', async () => {
  await render(<Differences />);
  expect(screen.getByText('After closing')).toBeTruthy();
  await fireEvent.press(screen.getByText('Water over'));
  // No person on it: charging is done on the web.
  expect(screen.queryByText(/^Charge /)).toBeNull();
  await fireEvent.press(screen.getByText('Write off'));
  await fireEvent.press(screen.getAllByRole('button', { name: 'Write off' })[0]);
  expect(mockDecide).not.toHaveBeenCalled();
  expect(screen.getByText('Say why it is written off.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Why is it written off?'), 'Counting error on the floor');
  await fireEvent.press(screen.getAllByRole('button', { name: 'Write off' })[0]);
  expect(mockDecide).toHaveBeenCalledWith(1103, { decision: 'write_off', reason: 'Counting error on the floor' }, 'k-1');
});

// Why: a shortage may be charged to the person it is on (plan 13 §6.7).
it('charges the person the difference is on', async () => {
  await render(<Differences />);
  await fireEvent.press(screen.getByText('Money short'));
  await fireEvent.press(screen.getByText('Charge Kwesi Appiah'));
  await fireEvent.press(screen.getAllByRole('button', { name: 'Charge Kwesi Appiah' })[0]);
  expect(mockDecide).toHaveBeenCalledWith(1102, { decision: 'charge', reason: undefined }, 'k-1');
  await screen.findByText('Charged to Kwesi Appiah.');
});
