import { fireEvent, render, screen } from '@testing-library/react-native';

import DayClose from '@/app/(app)/gate/day';
import { setupI18n } from '@/i18n';

const mockDay = { date: '2026-12-21', state: 'open', uom: 'bags', opening: '180', produced: '640', loaded_with_invoice: '400', loaded_without_invoice: '100', truck_loads: null, expected_closing: '320', floor_count: null as string | null, difference: null as string | null, open_shifts: [] as { id: number; name: string }[], waiting_for_invoice: 2 };
const mockClose = jest.fn(async () => ({ data: { ...mockDay, state: 'closed', floor_count: '310', difference: '-10' } }));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), canGoBack: () => true } }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({ api: { gateDay: jest.fn(), closeDay: mockClose }, online: true, newKey: () => 'k-1', access: {}, company: { id: 9, currency: 'GHS' } }),
  useServerQuery: () => ({ data: { data: { data: mockDay } } }),
}));

beforeAll(() => { setupI18n('en'); });

// Why: the floor count closes the day; expected and difference are the
// server's figures (plan 13 §6.6), and waiting loads do not stop closing.
it("sends the floor count and shows the server's difference", async () => {
  await render(<DayClose />);
  expect(screen.getByText('Loads waiting for an invoice: 2. They stay on the list and do not stop closing.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Bags counted on the floor'), '310');
  await fireEvent.press(screen.getByText('Close the day'));
  await screen.findByText('Day closed');
  expect(mockClose).toHaveBeenCalledWith('2026-12-21', { floor_count: 310 }, 'k-1');
  expect(screen.getByText('-10 bags')).toBeTruthy();
});

// Why: the server refuses closing while a shift is open; say so before counting.
it('says which shift is still open and does not close', async () => {
  mockDay.open_shifts = [{ id: 3, name: 'Night shift' }];
  await render(<DayClose />);
  expect(screen.getByText('Submit Night shift first: a shift is still open.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Close the day'));
  expect(mockClose).toHaveBeenCalledTimes(1);
  mockDay.open_shifts = [];
});
