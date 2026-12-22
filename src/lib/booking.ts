import * as ImagePicker from 'expo-image-picker';

import type { Tone } from '@/components/badge';

import type { BookingState } from './api';

/** A state is said in words too (brand rule); the tone backs it up. */
export function bookingTone(state: BookingState): Tone {
  if (state === 'approved') return 'good';
  if (state === 'requested' || state === 'in_use') return 'waiting';
  if (state === 'refused' || state === 'no_show') return 'problem';
  return 'neutral';
}

/** The three lists of "My bookings": what is coming, what is out now, and the rest. */
export const UPCOMING: BookingState[] = ['requested', 'approved'];
export const IN_USE: BookingState[] = ['in_use'];

/** "8:30" or "08:30" → minutes after midnight; null when it is not a time of day. */
export function minutesOf(text: string) {
  const match = text.trim().match(/^([01]?\d|2[0-3])[:.h]([0-5]\d)$/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/**
 * A day (0 today, 1 tomorrow, …) and a time typed on the phone, as an ISO
 * time. Local to the phone, like the clock the person reads; the server
 * keeps it in UTC.
 */
export function windowTime(dayOffset: number, time: string, now = new Date()) {
  const minutes = minutesOf(time);
  if (minutes === null) return null;
  const at = new Date(now);
  at.setDate(at.getDate() + dayOffset);
  at.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return at.toISOString();
}

/** A reading with one decimal at most, as the server stores it. */
export function readingValue(text: string) {
  const value = text.replace(/\s/g, '').replace(',', '.');
  return /^\d+(\.\d)?$/.test(value) ? value : null;
}

export type Photo = { uri: string; name: string; type: string };

/** A photo for a multipart upload (check-out and check-in, online only). */
export async function takeUploadPhoto(): Promise<Photo | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return null;
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6, exif: false });
  const asset = result.canceled ? undefined : result.assets[0];
  return asset ? { uri: asset.uri, name: asset.fileName ?? `photo-${Date.now()}.jpg`, type: asset.mimeType ?? 'image/jpeg' } : null;
}

/** The multipart body of a check-out or a check-in. React Native's FormData takes a file as {uri, name, type}. */
export function handoverForm(fields: Record<string, string | undefined>, photos: Photo[]) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) if (value !== undefined) form.append(name, value);
  for (const photo of photos) form.append('photos[]', photo as unknown as Blob);
  return form;
}
