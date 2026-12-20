import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import BatchCheck from '@/app/(app)/batch/[id]';
import { setupI18n } from '@/i18n';
import type { Batch } from '@/lib/api';
import { RequestError } from '@/lib/session';

const mockRelease = jest.fn();
const mockHold = jest.fn();
const mockBack = jest.fn();
let mockOnline = true;
let mockBatch: Batch;
const waitingBatch: Batch = {
  lot: { id: 204, name: 'LOT-204', product: 'Sachet water' },
  quality_state: 'held',
  checks: [{ id: 'seal', label: 'Seal check', kind: 'pass_fail' }, { id: 'chlorine', label: 'Chlorine residual', kind: 'pass_fail' }],
};

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), push: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: '204' }),
}));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn(async () => {}) }) }));
let mockKeys = 0;
jest.mock('@/state/app', () => ({
  useApp: () => ({ api: { batch: jest.fn(), release: mockRelease, hold: mockHold }, access: { quality_check: true }, online: mockOnline, newKey: () => `key-${++mockKeys}` }),
  useServerQuery: () => ({ isPending: false, error: null, data: { data: { data: mockBatch }, fromCache: false } }),
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => { mockRelease.mockReset(); mockHold.mockReset(); mockBack.mockReset(); mockOnline = true; mockBatch = waitingBatch; });

const answer = (name: string) => fireEvent.press(screen.getByRole('radio', { name }));
const release = () => screen.getByRole('button', { name: 'Release' });

// Text, null and missing: production does not send the field yet (lead, 2026-12-19 14:07).
it('shows why a batch was held, in plain text, and nothing when nobody said', async () => {
  mockBatch = { ...waitingBatch, reason: "Seal leaks on <b>two</b> bags, it's wet" };
  const held = await render(<BatchCheck />);
  expect(screen.getByText("Held: Seal leaks on <b>two</b> bags, it's wet")).toBeTruthy();
  await held.unmount();
  for (const batch of [{ ...waitingBatch, reason: null }, waitingBatch]) {
    mockBatch = batch;
    const view = await render(<BatchCheck />);
    expect(screen.getByText('LOT-204')).toBeTruthy();
    expect(screen.queryByText(/^Held/)).toBeNull();
    await view.unmount();
  }
});

it('releases only when every check is done and none failed', async () => {
  mockRelease.mockResolvedValueOnce({ data: mockBatch });
  await render(<BatchCheck />);
  await fireEvent.press(release());
  expect(mockRelease).not.toHaveBeenCalled();
  await answer('Seal check: Pass');
  await answer('Chlorine residual: Pass');
  await fireEvent.press(release());
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(mockRelease).toHaveBeenCalledWith(204, [{ check_id: 'seal', passed: true }, { check_id: 'chlorine', passed: true }], expect.any(String));
});

it('a failed check blocks release and says to hold', async () => {
  await render(<BatchCheck />);
  await answer('Seal check: Pass');
  await answer('Chlorine residual: Fail');
  expect(screen.getByText('A check failed. Hold this batch.')).toBeTruthy();
  await fireEvent.press(release());
  expect(mockRelease).not.toHaveBeenCalled();
});

it('asks why before holding, then holds with the reason', async () => {
  mockHold.mockResolvedValueOnce({ data: mockBatch });
  await render(<BatchCheck />);
  const footer = screen.getByRole('button', { name: 'Hold batch' });
  await fireEvent.press(footer);
  const confirm = screen.getAllByRole('button', { name: 'Hold batch' }).find(button => button !== footer)!;
  await fireEvent.press(confirm);
  expect(await screen.findByText('Say why the batch is held.')).toBeTruthy();
  expect(mockHold).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('Reason'), ' Seal leaks ');
  await fireEvent.press(confirm);
  await waitFor(() => expect(mockHold).toHaveBeenCalledWith(204, 'Seal leaks', expect.any(String)));
});

it('refuses cleanly offline: release and hold are never kept for later', async () => {
  mockOnline = false;
  await render(<BatchCheck />);
  expect(screen.getByText('A connection is needed to release or hold a batch.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Hold batch' }));
  expect(mockHold).not.toHaveBeenCalled();
});

// Lead, 14:40: the server judges every check again and refuses Release (422)
// whatever `passed` says. Its words are shown, and the next try goes
// under a new key (the refused one did nothing).
it('shows the server refusal of a release and retries under a new key', async () => {
  const refusal = 'Chlorine residual is outside its range.';
  mockRelease.mockRejectedValueOnce(new RequestError(422, refusal, { results: [refusal] })).mockResolvedValueOnce({ data: mockBatch });
  await render(<BatchCheck />);
  await answer('Seal check: Pass');
  await answer('Chlorine residual: Pass');
  await fireEvent.press(release());
  expect(await screen.findByText(refusal)).toBeTruthy();
  expect(mockBack).not.toHaveBeenCalled();
  await fireEvent.press(release());
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(mockRelease.mock.calls[1][2]).not.toBe(mockRelease.mock.calls[0][2]);
});
