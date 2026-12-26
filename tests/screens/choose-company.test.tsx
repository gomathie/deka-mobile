import { act, fireEvent, render, screen } from '@testing-library/react-native';

import ChooseCompany from '@/app/choose-company';
import { setupI18n } from '@/i18n';

const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockCanGoBack = false;
let mockStatus = 'choose-company';
let mockCompany: { id: number } | null = null;
const mockChoose = jest.fn((id: number) => { mockStatus = 'ready'; mockCompany = { id }; });
const mockSignOut = jest.fn(async () => {});

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { replace: (...a: unknown[]) => mockReplace(...a), back: () => mockBack(), canGoBack: () => mockCanGoBack } }));
jest.mock('@/state/app', () => ({
  useApp: () => ({
    profile: { companies: [{ id: 7, name: 'Northstar Logistics', currency: 'GHS' }, { id: 9, name: 'Clearbrook Water', currency: 'GHS' }] },
    company: mockCompany, status: mockStatus, chooseCompany: mockChoose, signOut: mockSignOut, online: true, outbox: [],
  }),
}));

beforeAll(() => setupI18n('en'));
beforeEach(() => { jest.clearAllMocks(); mockStatus = 'choose-company'; mockCompany = null; mockCanGoBack = false; });

// Why: right after signing in, a person with two companies picked one and
// stayed on this screen (owner's phone, 2026-12-26). They must reach home.
it('opens home after the first choice, once the session is ready', async () => {
  const view = await render(<ChooseCompany />);
  await fireEvent.press(screen.getByLabelText('Open Clearbrook Water'));
  expect(mockChoose).toHaveBeenCalledWith(9);
  await act(async () => { view.rerender(<ChooseCompany />); });
  expect(mockReplace).toHaveBeenCalledWith('/');
  expect(mockBack).not.toHaveBeenCalled();
});

// Why: changing company from More goes back to where the person was.
it('goes back when the company was changed from inside the app', async () => {
  mockStatus = 'ready';
  mockCompany = { id: 9 };
  mockCanGoBack = true;
  const view = await render(<ChooseCompany />);
  await fireEvent.press(screen.getByLabelText('Open Northstar Logistics'));
  await act(async () => { view.rerender(<ChooseCompany />); });
  expect(mockBack).toHaveBeenCalled();
  expect(mockReplace).not.toHaveBeenCalled();
});

// Why: someone who signed in with the wrong account must not be stuck here.
it('signs out from the company list', async () => {
  await render(<ChooseCompany />);
  await fireEvent.press(screen.getByText('Sign out'));
  expect(mockSignOut).toHaveBeenCalled();
});
