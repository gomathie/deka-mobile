import * as SecureStore from 'expo-secure-store';
import { createSession } from './session';

export function nativeSession(
  base: string,
  clearCache: () => Promise<void>,
  clearQueue: () => Promise<void>,
  signedOut: () => void,
  language?: () => string,
) {
  // Switching between the local server and a mock must never forward a saved token.
  const key = 'deka.' + Array.from(base, c => c.charCodeAt(0).toString(16)).join('.');
  return createSession(base, {
    read: () => SecureStore.getItemAsync(key),
    save: token => SecureStore.setItemAsync(key, token),
    async wipe() {
      // Attempt every cleanup even when one store fails.
      const results = await Promise.allSettled([
        SecureStore.deleteItemAsync(key), clearCache(), clearQueue(),
      ]);
      if (results.some(result => result.status === 'rejected')) throw new Error('cleanup');
    },
  }, signedOut, language);
}
