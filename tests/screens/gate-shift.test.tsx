import { fireEvent, render, screen } from '@testing-library/react-native';

import BaggerLine from '@/app/(app)/gate/shift/[id]/bagger';
import ShiftPage from '@/app/(app)/gate/shift/[id]/index';
import { setupI18n } from '@/i18n';

const mockShift = {
  id: 302, name: 'afternoon', date: '2026-12-21', state: 'open', waste: null as string | null,
  issues: [{ id: 410, operator: { id: 5, name: 'Yaw Darko' }, film_rolls: '2', film_kg: '49.5', outer_bags: '700', issued_at: '2026-12-21T14:05:00Z' }],
  lines: [{ bagger: { id: 81, name: 'Abena Mensah' }, assigned: '340', unused: '20', finished: '320', exchanges: '3' }],
  figures: { bags_issued: '700', finished: '320', waste: '0', bags_used: '320', film_kg: '49.5', expected_return: '380' },
  bag_check: null,
};
const mockSubmit = jest.fn(async () => ({ data: { ...mockShift, state: 'submitted' }, warnings: ['Exchanges (3) are more than the waste counted (0).'] }));
const mockLine = jest.fn(async () => ({ data: mockShift }));
const mockBack = jest.fn();
let mockParams: Record<string, string> = { id: '302' };
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { back: () => mockBack(), push: jest.fn(), canGoBack: () => true }, useLocalSearchParams: () => mockParams }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({
    api: { factoryShift: jest.fn(), submitShift: mockSubmit, saveWaste: jest.fn(), baggers: jest.fn(), saveBaggerLine: mockLine },
    online: true, newKey: () => 'k-1', access: { materials: true, bagger_register: true }, company: { id: 9 },
  }),
  useServerQuery: (key: (string | number)[]) => ({ data: { data: { data: key[0] === 'gate-baggers' ? [{ id: 81, name: 'Abena Mensah' }, { id: 83, name: 'Ama Boateng' }] : mockShift } } }),
}));

beforeAll(() => { setupI18n('en'); });

// Why: the figures are the server's (plan 13 §8a), and submitting makes the
// production, so the phone asks once more and shows the server's warning.
it("shows the server's figures and submits the shift after asking once more", async () => {
  mockParams = { id: '302' };
  await render(<ShiftPage />);
  expect(screen.getByText('Bags to come back')).toBeTruthy();
  expect(screen.getByText('2 rolls (49.5 kg), 700 bags')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Submit shift' }));
  // The page's button opens the sheet; the sheet's own button is the last one.
  const buttons = screen.getAllByRole('button', { name: 'Submit shift' });
  await fireEvent.press(buttons[buttons.length - 1]);
  expect(mockSubmit).toHaveBeenCalledWith(302, 'k-1');
  await screen.findByText('Exchanges (3) are more than the waste counted (0).');
});

// Why: one bagger's line at a time (plan 13 §8a), so an older copy on
// another phone cannot wipe the other lines.
it("saves one bagger's line, never the whole register", async () => {
  mockParams = { id: '302', bagger: '81' };
  await render(<BaggerLine />);
  await fireEvent.changeText(screen.getByLabelText('Bags back unused'), '25');
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(mockLine).toHaveBeenCalledWith(302, 81, { assigned: 340, unused: 25, exchanges: 3 }, 'k-1');
  expect(mockBack).toHaveBeenCalled();
});
