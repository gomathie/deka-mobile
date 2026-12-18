// Display only. Every figure comes from the server as it is (plan: the app
// never computes a figure); this file only writes it the way the reader's
// language expects.
// One currency style everywhere (lead's review, 2026-12-18): "GH₵ 2,450",
// the local symbol, a space after a leading symbol, cents only when present.
export function formatMoney(amount: string | number | null | undefined, currency: string, locale: string) {
  if (amount === null || amount === undefined || amount === '') return '—';
  const value = typeof amount === 'number' ? amount : Number(amount);
  if (!Number.isFinite(value)) return String(amount);
  const whole = Number.isInteger(value);
  try {
    const parts = new Intl.NumberFormat(locale, {
      style: 'currency', currency, currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2,
    }).formatToParts(value);
    return parts.map((part, i) =>
      part.type === 'currency' && i < parts.length - 1 && parts[i + 1].type !== 'literal' ? part.value + '\u00a0' : part.value,
    ).join('');
  } catch {
    return `${currency} ${whole ? value : value.toFixed(2)}`;
  }
}

export function formatQuantity(value: string | number | null | undefined, locale: string) {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  return Number.isFinite(n) ? new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(n) : String(value);
}

export function formatDate(iso: string | null | undefined, locale: string) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

export function formatTime(iso: string | null | undefined, locale: string) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(date);
}

/** A percentage the server gives as a number of percent (10 means 10 %). */
export function formatPercent(value: string | number, locale: string) {
  const n = Number(value);
  return Number.isFinite(n) ? new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 }).format(n / 100) : String(value);
}

/**
 * Today as YYYY-MM-DD in a company's time zone (from /me). Why: an invoice
 * is overdue when its due date is before today where the company is (lead,
 * 14:40), not where the phone happens to be. An unknown zone, or none yet,
 * falls back to the phone's own day.
 */
export function todayIn(timeZone: string | null | undefined, now = new Date()) {
  if (!timeZone) return localDate(now);
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    const part = (type: string) => parts.find(p => p.type === type)?.value;
    const [y, m, d] = [part('year'), part('month'), part('day')];
    return y && m && d ? `${y}-${m}-${d}` : localDate(now);
  } catch {
    return localDate(now);
  }
}

/** Today's date as YYYY-MM-DD in the phone's own time zone. */
export function localDate(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** An ISO 8601 time with the phone's zone offset, as the server asks (lead, 2026-12-18). */
export function isoWithZone(date = new Date()) {
  const pad = (n: number) => String(Math.trunc(Math.abs(n))).padStart(2, '0');
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  return `${localDate(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${sign}${pad(offset / 60)}:${pad(offset % 60)}`;
}

/** The currency's local symbol alone ("GH₵"), for the start of an amount field. */
export function currencySymbol(currency: string, locale: string) {
  try {
    const part = new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
      .formatToParts(0)
      .find(p => p.type === 'currency');
    return part?.value ?? currency;
  } catch {
    return currency;
  }
}

/**
 * What a person types into an amount field, kept as a decimal string the
 * server reads ("2450.5"): digits, one dot, two decimals at most. A comma is
 * taken as the decimal mark (French keyboards). Never rounded or recomputed.
 */
export function amountInput(text: string) {
  const cleaned = text.replace(/\s/g, '').replace(',', '.').replace(/[^0-9.]/g, '');
  const [whole, ...rest] = cleaned.split('.');
  return rest.length ? `${whole}.${rest.join('').slice(0, 2)}` : whole;
}
