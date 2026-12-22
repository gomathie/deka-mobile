import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';

import type { Tone } from '@/components/badge';

import type { StopState, TripState } from './api';
import type { QueueItem, QueueKind } from './queue';

/** The driver's writes that may wait on the phone (protected decision "Offline writes", unparked 2026-12-22). */
export const DRIVER_KINDS: QueueKind[] = ['trip_start', 'trip_complete', 'delivery_proof', 'stop_problem', 'fuel_entry'];

/** A state is said in words too (brand rule); the tone only backs it up. */
export const tripStateTone = (state: TripState): Tone => (state === 'done' ? 'good' : state === 'started' ? 'waiting' : 'neutral');
export const stopStateTone = (state: StopState): Tone => (state === 'delivered' ? 'good' : state === 'failed' ? 'problem' : 'neutral');

/**
 * A write for this path still waiting in the outbox. The saved trip is the
 * server's last answer, so a start or a delivery made without network shows
 * as "waiting to send" from here until the server has it.
 */
export function waitingFor(outbox: QueueItem[], path: string, kinds: QueueKind[]) {
  return outbox.find(item => item.path === path && kinds.includes(item.kind));
}

/** A reading as the driver typed it: digits with one optional decimal point or comma. */
export function odometerValue(text: string) {
  const value = text.replace(/\s/g, '').replace(',', '.');
  return /^\d+(\.\d+)?$/.test(value) ? value : null;
}

/**
 * One photo, small enough to wait in the outbox as text (JPEG, base64).
 * The plan proposed a file upload; text keeps the offline queue to one kind
 * of body. Asked of the lead with the driver shapes.
 */
export async function takePhoto(): Promise<string | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return null;
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.4, base64: true, exif: false });
  return result.canceled ? null : result.assets[0]?.base64 ?? null;
}

/**
 * Where the phone is, read once when a delivery is saved and never in the
 * background. Refused or too slow: the delivery is saved without a place.
 */
export async function readPlace(): Promise<{ latitude: number; longitude: number; accuracy_m: number | null } | null> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return null;
    const timeout = new Promise<null>(resolve => setTimeout(() => resolve(null), 8000));
    const position = await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), timeout]);
    if (!position) return null;
    return { latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy_m: position.coords.accuracy ?? null };
  } catch {
    return null;
  }
}
