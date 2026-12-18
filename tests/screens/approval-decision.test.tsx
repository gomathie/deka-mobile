import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import Decision from '@/app/(app)/approvals/[type]/[id]';
import { setupI18n } from '@/i18n';
import type { Approval } from '@/lib/api';

const mockDecide = jest.fn();
const mockBack = jest.fn();
let mockOnline = true;
const mockItem: Approval = {
  id: 301, type: 'expense', title: 'Fuel for delivery van', requested_by: 'Kojo Asante',
  requested_at: '2026-12-18T08:25:00Z', amount: '480.00', currency: 'GHS', summary: 'Van 04', actions: ['approve', 'refuse'],
};

jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), push: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ type: 'expense', id: '301' }),
}));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn(async () => {}) }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({ api: { decide: mockDecide, approvals: jest.fn() }, online: mockOnline, newKey: () => 'decision-key', outbox: [], status: 'ready' }),
  useServerQuery: () => ({ isPending: false, error: null, data: { data: { data: [mockItem] }, fromCache: false } }),
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => { mockDecide.mockReset(); mockBack.mockReset(); mockOnline = true; });

it('asks for a reason before refusing, without calling the server', async () => {
  await render(<Decision />);
  await fireEvent.press(screen.getByRole('button', { name: 'Refuse' }));
  expect(await screen.findByText('Add a reason so the requester knows why.')).toBeTruthy();
  expect(mockDecide).not.toHaveBeenCalled();
});

it('sends the decision once with its idempotency key, then goes back', async () => {
  mockDecide.mockResolvedValueOnce({ data: mockItem });
  await render(<Decision />);
  await fireEvent.changeText(screen.getByLabelText('Reason for your decision'), ' Over budget ');
  await fireEvent.press(screen.getByRole('button', { name: 'Refuse' }));
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(mockDecide).toHaveBeenCalledWith('expense', 301, 'refuse', 'Over budget', 'decision-key');
});

it('refuses cleanly offline: a decision is never kept for later', async () => {
  mockOnline = false;
  await render(<Decision />);
  expect(screen.getByText('A connection is needed to decide.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Approve' }));
  expect(mockDecide).not.toHaveBeenCalled();
});
