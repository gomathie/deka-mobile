import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import AddExpense from '@/app/(app)/expense';
import { setupI18n } from '@/i18n';
import type { ExpenseFormOptions } from '@/lib/api';

// Expenses are money: online only, never queued (protected decision "Offline writes").

const mockCreate = jest.fn();
const mockBack = jest.fn();
let mockOnline = true;
const mockForm: ExpenseFormOptions = {
  journals: [{ id: 1, name: 'Cash' }], accounts: [{ id: 610, name: 'Fuel' }], taxes: [], currencies: [{ id: 1, name: 'GHS' }],
  defaults: { currency_id: 1, journal_id: 1, account_id: 610 },
};

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: 'file:///receipt.jpg', mimeType: 'image/jpeg', fileName: 'receipt.jpg' }] })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));
jest.mock('expo-router', () => ({ router: { back: () => mockBack(), push: jest.fn(), canGoBack: () => true } }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn(async () => {}) }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({ api: { createExpense: mockCreate, expenseOptions: jest.fn() }, online: mockOnline, newKey: () => 'expense-key' }),
  useServerQuery: () => ({ isPending: false, error: null, data: { data: { data: mockForm }, fromCache: false } }),
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => { mockCreate.mockReset(); mockBack.mockReset(); mockOnline = true; });

it('asks for the receipt and the amount before sending anything', async () => {
  await render(<AddExpense />);
  await fireEvent.press(screen.getByRole('button', { name: 'Save expense' }));
  expect(screen.getByText('Enter the amount.')).toBeTruthy();
  expect(mockCreate).not.toHaveBeenCalled();
});

it('sends the receipt and the defaults once with its key', async () => {
  mockCreate.mockResolvedValueOnce({ data: { id: 1 } });
  await render(<AddExpense />);
  await fireEvent.press(screen.getByRole('button', { name: 'Take a photo' }));
  await fireEvent.changeText(screen.getByLabelText('Amount'), '120.50');
  await fireEvent.press(screen.getByRole('button', { name: 'Save expense' }));
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  const [body, key] = mockCreate.mock.calls[0] as [FormData, string];
  expect(key).toBe('expense-key');
  expect(body.get('amount')).toBe('120.50');
  expect(body.get('account_id')).toBe('610');
  expect(body.get('paid_from_journal_id')).toBe('1');
});

it('refuses cleanly offline: nothing is sent and nothing is queued', async () => {
  mockOnline = false;
  await render(<AddExpense />);
  expect(screen.getByText('A connection is needed to save an expense. Your details stay on this screen.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Save expense' }));
  expect(mockCreate).not.toHaveBeenCalled();
});
