import { formatMoney, isoWithZone, localDate } from '../src/lib/format';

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
