import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';

import type { Tone } from '@/components/badge';

import type { Stop, TripState } from './api';
import type { QueueItem, QueueKind } from './queue';

/** The driver's writes that may wait on the phone (protected decision "Offline writes", unparked 2026-12-22). */
export const DRIVER_KINDS: QueueKind[] = ['trip_start', 'trip_complete', 'delivery_proof', 'stop_problem', 'fuel_entry'];

/** A state is said in words too (brand rule); the tone only backs it up. */
export const tripStateTone = (state: TripState): Tone =>
  state === 'completed' ? 'good' : state === 'in_progress' ? 'waiting' : state === 'cancelled' ? 'problem' : 'neutral';

/**
 * Where a stop stands, for its label. A delivery's outcome lives on its
 * shipment (lead's contract, v1.25.19): delivered or failed there wins over
 * the stop's own state (pending, arrived, departed, skipped).
 */
export type StopOutcome = 'delivered' | 'failed' | Stop['state'];
export function stopOutcome(stop: Stop): StopOutcome {
  if (stop.shipment?.state === 'delivered') return 'delivered';
  if (stop.shipment?.state === 'failed_delivery') return 'failed';
  return stop.state;
}
export const stopOutcomeTone = (outcome: StopOutcome): Tone => (outcome === 'delivered' ? 'good' : outcome === 'failed' ? 'problem' : 'neutral');

/** The stop's name on a list: the customer, else whom to ask for, else its place. */
export const stopTitle = (stop: Stop) => stop.shipment?.customer ?? stop.contact_name ?? stop.shipment?.destination ?? stop.shipment?.name ?? '';

/**
 * A write for this path still waiting in the outbox. The saved trip is the
 * server's last answer, so a start or a delivery made without network shows
 * as "waiting to send" from here until the server has it.
 */
export function waitingFor(outbox: QueueItem[], path: string, kinds: QueueKind[]) {
  return outbox.find(item => item.path === path && kinds.includes(item.kind));
}

/** A number as the driver typed it (a reading, litres, an amount): digits with one optional decimal point or comma. */
export function numberValue(text: string) {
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
