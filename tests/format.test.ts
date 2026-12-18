import { formatMoney, formatPercent, isoWithZone, localDate, todayIn } from '../src/lib/format';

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
