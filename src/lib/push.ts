import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { Api } from './api';

// Alerts show while the app is open too; no sound for business alerts.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

let registered: { company: number; id: number } | undefined;

/**
 * Registers this phone for the person's alerts in the open company (plan M0:
 * one device row per user and company). Quietly does nothing on a simulator,
 * without permission, or when the build has no push setup (Firebase file is
 * the owner's to add; see docs/eas-setup.md).
 */
export async function registerForPush(api: Api, company: number) {
  if (registered?.company === company || !Device.isDevice) return;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', { name: 'DEKA', importance: AndroidImportance.DEFAULT });
    }
    const current = await Notifications.getPermissionsAsync();
    const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return;
    const token = await Notifications.getDevicePushTokenAsync();
    const result = await api.registerDevice(token.type === 'ios' ? 'ios' : 'android', String(token.data));
    registered = { company, id: result.data.id };
  } catch {
    // No push setup in this build, or the server refused: the app works without alerts.
  }
}

/** Before sign-out, so the next person on this phone gets no alerts meant for this one. */
export async function unregisterPush(api: Api) {
  const device = registered;
  registered = undefined;
  if (device) await api.removeDevice(device.id).catch(() => {});
}
