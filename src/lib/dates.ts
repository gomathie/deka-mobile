import type { TFunction } from 'i18next';

import { formatDate, localDate } from './format';

/**
 * The days a person picks from for a payment or an expense: today and the
 * days before. Recording happens close to the event, so a short list in a
 * sheet replaces a calendar package (no new dependency).
 */
export function recentDays(t: TFunction, locale: string, count = 14, now = new Date()) {
  return Array.from({ length: count }, (_, i) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12);
    const value = localDate(day);
    const label = i === 0 ? t('common.today') : i === 1 ? t('common.yesterday') : formatDate(day.toISOString(), locale);
    return { value, label, note: i < 2 ? formatDate(day.toISOString(), locale) : undefined };
  });
}
