import * as store from 'expo-secure-store';
import { nativeSession } from '../src/lib/native-session';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

afterEach(() => jest.restoreAllMocks());

it('wipes SecureStore, cache and queue on authenticated 401 and returns to sign-in', async () => {
  const cache = jest.fn(async () => {});
  const queue = jest.fn(async () => {});
  const exit = jest.fn();
  const session = nativeSession('https://example.test', cache, queue, exit);
  jest.mocked(store.getItemAsync).mockResolvedValue('fixture');
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({ status: 401 } as Response);
  await expect(session.restore()).rejects.toThrow('session');
  for (const fn of [store.deleteItemAsync, cache, queue, exit]) expect(fn).toHaveBeenCalledTimes(1);
});
