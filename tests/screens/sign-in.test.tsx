import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import SignIn from '@/app/sign-in';
import { setupI18n } from '@/i18n';
import { RequestError } from '@/lib/session';

const mockSignIn = jest.fn();
const mockSetLanguage = jest.fn();
let mockHasServer = true;

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@/state/app', () => ({
  useApp: () => ({ signIn: mockSignIn, hasServer: mockHasServer, language: 'en', setLanguage: mockSetLanguage, online: true, outbox: [], status: 'signed-out' }),
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => { mockSignIn.mockReset(); mockHasServer = true; });

it('asks for both fields before calling the server', async () => {
  await render(<SignIn />);
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByText('Enter your email or username and your password.')).toBeTruthy();
  expect(mockSignIn).not.toHaveBeenCalled();
});

it("shows the server's refusal in its own words and clears the password", async () => {
  mockSignIn.mockRejectedValueOnce(new RequestError(422, 'The provided credentials are incorrect.'));
  await render(<SignIn />);
  await fireEvent.changeText(screen.getByLabelText('Email or username'), ' office ');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'wrong');
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByText('The provided credentials are incorrect.')).toBeTruthy();
  expect(mockSignIn).toHaveBeenCalledWith(' office ', 'wrong');
  await waitFor(() => expect(screen.getByLabelText('Password').props.value).toBe(''));
});

it('says when it is being slowed down after too many tries', async () => {
  mockSignIn.mockRejectedValueOnce(new RequestError(429, 'Too Many Attempts.'));
  await render(<SignIn />);
  await fireEvent.changeText(screen.getByLabelText('Email or username'), 'office');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'x');
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByText('Too many tries. Wait a minute, then try again.')).toBeTruthy();
});

it('cannot sign in when the build has no server address', async () => {
  mockHasServer = false;
  await render(<SignIn />);
  expect(screen.getByText('This app has no server address yet. Ask your administrator.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  expect(mockSignIn).not.toHaveBeenCalled();
});
