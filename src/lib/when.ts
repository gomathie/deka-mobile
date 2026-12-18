import type { Transfer } from './api';
import { formatDate, formatTime, localDate } from './format';

/** "11:00" (or "Today, 11:00" when a label is given) for today, else "18 Dec 2026, 11:00". */
export function when(iso: string | null, lang: string, today: string, todayLabel?: string) {
  if (!iso) return '';
  const isToday = localDate(new Date(iso)) === today;
  const day = isToday ? todayLabel : formatDate(iso, lang);
  return `${day ? day + ', ' : ''}${formatTime(iso, lang)}`;
}

export function transferPlaces(transfer: Transfer) {
  return transfer.partner?.name ?? `${transfer.source_location?.full_name ?? transfer.source_location?.name ?? ''} → ${transfer.destination_location?.full_name ?? transfer.destination_location?.name ?? ''}`;
}
