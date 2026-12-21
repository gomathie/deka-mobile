import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import Decision from '@/app/(app)/approvals/[type]/[id]';
import { setupI18n } from '@/i18n';
import type { Approval } from '@/lib/api';

const mockDecide = jest.fn();
const mockBack = jest.fn();
let mockOnline = true;
let mockItem: Approval;
const expense: Approval = {
  id: 301, type: 'expense', title: 'Fuel for delivery van', requested_by: 'Kojo Asante',
  requested_at: '2026-12-18T08:25:00Z', amount: '480.00', currency: 'GHS', summary: 'Van 04', actions: ['approve', 'refuse'],
};

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), push: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ type: mockItem.type, id: String(mockItem.id) }),
}));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn(async () => {}) }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({ api: { decide: mockDecide, approvals: jest.fn() }, online: mockOnline, newKey: () => 'decision-key', outbox: [], status: 'ready' }),
  useServerQuery: () => ({ isPending: false, error: null, data: { data: { data: [mockItem] }, fromCache: false } }),
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => { mockDecide.mockReset(); mockBack.mockReset(); mockOnline = true; mockItem = expense; });

// The page's button opens the confirm sheet; the sheet's own button,
// which comes before the page's footer, decides.
const ask = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const confirm = (name: string) => fireEvent.press(screen.getAllByRole('button', { name })[0]);

// Why: one tap must never decide (lead, 2026-12-19): the sheet says what is about to happen.
it('asks before approving, and sends nothing until then', async () => {
  mockDecide.mockResolvedValueOnce({ data: mockItem });
  await render(<Decision />);
  await ask('Approve');
  expect(screen.getByText('Approve this expense?')).toBeTruthy();
  expect(mockDecide).not.toHaveBeenCalled();
  await confirm('Approve');
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(mockDecide).toHaveBeenCalledWith('expense', 301, 'approve', '', 'decision-key');
});

it('asks for a reason before refusing, without calling the server', async () => {
  await render(<Decision />);
  await ask('Refuse');
  await confirm('Refuse');
  expect(await screen.findByText('Add a reason so the requester knows why.')).toBeTruthy();
  expect(mockDecide).not.toHaveBeenCalled();
});

it('sends the decision once with its idempotency key, then goes back', async () => {
  mockDecide.mockResolvedValueOnce({ data: mockItem });
  await render(<Decision />);
  await ask('Refuse');
  await fireEvent.changeText(screen.getByLabelText('Reason for your decision'), ' Over budget ');
  await confirm('Refuse');
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(mockDecide).toHaveBeenCalledTimes(1);
  expect(mockDecide).toHaveBeenCalledWith('expense', 301, 'refuse', 'Over budget', 'decision-key');
});

// Refusing a purchase order cancels it, as Cancel does on the web (lead, 10:58).
it('says that a refused purchase order is cancelled', async () => {
  mockItem = { ...expense, id: 512, type: 'purchase_order' };
  await render(<Decision />);
  await ask('Refuse');
  expect(screen.getByText('The order is cancelled in DEKA.')).toBeTruthy();
});

// The server's `actions` decide the buttons: a booking with no vehicle offers only refuse.
it('offers no Approve for a booking without a vehicle, and says what to do', async () => {
  mockItem = { ...expense, id: 89, type: 'vehicle_booking', amount: undefined, actions: ['refuse'], starts_at: '2026-12-21T08:00:00Z', ends_at: '2026-12-21T17:00:00Z' };
  await render(<Decision />);
  expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  expect(screen.getByText('Choose a vehicle on the web to approve.')).toBeTruthy();
  expect(screen.getByText('Until')).toBeTruthy();
});

it('refuses cleanly offline: a decision is never kept for later', async () => {
  mockOnline = false;
  await render(<Decision />);
  expect(screen.getByText('A connection is needed to decide.')).toBeTruthy();
  await ask('Approve');
  expect(screen.queryByText('Approve this expense?')).toBeNull();
  expect(mockDecide).not.toHaveBeenCalled();
});
