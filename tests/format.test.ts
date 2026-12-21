import { currencySymbol, dateOf, formatDay, formatMoney, formatPercent, isoWithZone, localDate, moneyParts, todayIn } from '../src/lib/format';

it('shows the server amount as it is, in the reader language', () => {
  expect(formatMoney('2450.0000', 'GHS', 'en')).toBe('GH₵\u00a02,450');
  expect(formatMoney('2450.5', 'GHS', 'en')).toBe('GH₵\u00a02,450.50');
  expect(formatMoney('2450.5', 'GHS', 'fr')).toMatch(/^2\s450,50\sGH₵$/);
  expect(formatMoney(null, 'GHS', 'en')).toBe('—');
});

it('writes times in ISO 8601 with the phone zone, as the server asks', () => {
  const value = isoWithZone(new Date(2026, 11, 18, 9, 5, 7));
  expect(value).toMatch(/^2026-12-18T09:05:07[+-]\d{2}:\d{2}$/);
  expect(localDate(new Date(2026, 0, 2))).toBe('2026-01-02');
});

// Lead, 14:40: overdue is judged against today where the company is.
it('gives today in the company time zone, and the phone day when the zone is unknown', () => {
  const lateEvening = new Date('2026-12-18T23:30:00Z');
  expect(todayIn('Africa/Accra', lateEvening)).toBe('2026-12-18');
  expect(todayIn('Asia/Tokyo', lateEvening)).toBe('2026-12-19');
  expect(todayIn('America/Los_Angeles', lateEvening)).toBe('2026-12-18');
  expect(todayIn('Not/AZone', lateEvening)).toBe(localDate(lateEvening));
  expect(todayIn(undefined, lateEvening)).toBe(localDate(lateEvening));
});

it('writes a discount percentage in the reader language', () => {
  expect(formatPercent('10.00', 'en')).toBe('10%');
  expect(formatPercent(12.5, 'fr')).toMatch(/^12,5\s?%$/);
});

// Why: a large figure writes its currency smaller, but the words must stay the
// same text and the same order as everywhere else.
it('splits an amount without changing it, the currency where the language puts it', () => {
  for (const locale of ['en', 'fr', 'ru', 'ar']) {
    const parts = moneyParts('24800.50', 'GHS', locale);
    expect(parts.map(part => part.text).join('')).toBe(formatMoney('24800.50', 'GHS', locale));
    expect(parts.filter(part => part.symbol)).toHaveLength(1);
  }
  expect(moneyParts('2450', 'GHS', 'en')[0].symbol).toBe(true);
  expect(moneyParts('2450', 'GHS', 'fr').at(-1)?.symbol).toBe(true);
  expect(moneyParts(null, 'GHS', 'en')).toEqual([{ text: '—' }]);
});

it('leaves out the year only when it is this year', () => {
  const now = new Date(2026, 11, 19);
  expect(formatDay('2026-12-12', 'en', now)).toBe('Dec 12');
  expect(formatDay('2025-12-12', 'en', now)).toBe('Dec 12, 2025');
});

// Why: without the marks an Arabic screen showed "₵GH" instead of "GH₵".
it('keeps the currency sign in one piece in Arabic', () => {
  expect(formatMoney('2450', 'GHS', 'ar')).toContain('\u200eGH₵\u200e');
  expect(currencySymbol('GHS', 'ar')).toBe('\u200eGH₵\u200e');
  expect(currencySymbol('GHS', 'en')).toBe('GH₵');
});

// Why: production sends an invoice's day as midnight UTC (company 10,
// 2026-12-21). On a phone behind UTC that was the day before: due 4 Dec.
// Noon on the phone's own clock keeps the day in every time zone.
it('reads a day sent as midnight UTC as that day, at noon on the phone', () => {
  for (const sent of ['2026-12-05T00:00:00.000000Z', '2026-12-05T00:00:00Z', '2026-12-05']) {
    const day = dateOf(sent);
    expect([day.getFullYear(), day.getMonth() + 1, day.getDate(), day.getHours()]).toEqual([2026, 12, 5, 12]);
  }
  expect(dateOf('2026-12-05T09:30:00Z').toISOString()).toBe('2026-12-05T09:30:00.000Z');
});
