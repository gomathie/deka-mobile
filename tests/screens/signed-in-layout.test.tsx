import { render } from '@testing-library/react-native';

import SignedInLayout from '@/app/(app)/_layout';

const mockRegister = jest.fn();
jest.mock('expo-notifications', () => ({ useLastNotificationResponse: () => null }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, Stack: () => null }));
jest.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ colors: { background: '#fff' } }) }));
jest.mock('@/lib/push', () => ({ registerForPush: (...args: unknown[]) => mockRegister(...args) }));
jest.mock('@/state/app', () => ({ useApp: () => ({ api: 'api', company: { id: 10 }, access: { push: false } }) }));

// Why: the server turns `push` in /me true only once this phone has a device
// (dekaerp 28a15d5ae). Waiting for the flag would never register a phone.
it('registers the phone for alerts even while /me says push is off', async () => {
  await render(<SignedInLayout />);
  expect(mockRegister).toHaveBeenCalledWith('api', 10);
});
