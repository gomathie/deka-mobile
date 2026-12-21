import { fireEvent, render, screen } from '@testing-library/react-native';

import Outbox from '@/app/(app)/outbox';
import { setupI18n } from '@/i18n';
import type { QueueItem } from '@/lib/queue';

const mockRetry = jest.fn(async () => {});
const mockDiscard = jest.fn(async () => {});
let mockItems: QueueItem[] = [];
const item = (key: string, status: number, error: string): QueueItem => ({
  key, kind: 'stock_count', company: 7, method: 'PATCH', path: `/inventory/quants/${key}`, body: {}, label: `Count ${key}`,
  created_at: '2026-12-18T08:00:00Z', state: 'refused', attempts: 1, status, error,
} as QueueItem);

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));
jest.mock('@/state/app', () => ({
  useApp: () => ({ outbox: mockItems, queue: { retry: mockRetry, discard: mockDiscard, flush: jest.fn(async () => ({})) }, online: true, company: { id: 7 } }),
}));

beforeAll(() => { setupI18n('en'); });

// Brief: a refused entry is kept and shown; the person sends it again or removes it.
it('offers send again for a refusal the person can fix', async () => {
  mockItems = [item('a', 422, 'The counted quantity must be zero or more.')];
  await render(<Outbox />);
  expect(screen.getByText('The counted quantity must be zero or more.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Send again' }));
  expect(mockRetry).toHaveBeenCalledWith('a');
});

// Lead, 16:20: 409 means DEKA already made a record from this key with other
// details. Sending again cannot help, so only Remove is offered.
it('says a 409 was already sent and offers only remove', async () => {
  mockItems = [item('b', 409, 'Key reused with a different body.')];
  await render(<Outbox />);
  expect(screen.getByText('This was already sent with other details.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Send again' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Remove' }));
  expect(mockDiscard).toHaveBeenCalledWith('b');
});
