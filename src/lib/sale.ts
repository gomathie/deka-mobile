import type { SalesOptions } from './api';

/** A quantity as the server takes it: above zero, a dot for decimals. Null when it is not one. */
export function quantityValue(text: string) {
  const value = text.replace(/\s/g, '').replace(',', '.');
  return /^\d+(\.\d+)?$/.test(value) && Number(value) > 0 ? value : null;
}

/**
 * The total from the phone's saved prices, only as a guide: the server sets
 * the price from its price list when the quotation arrives (plan 09 PL-7).
 * Null while a line is incomplete or a price is unknown, so no wrong total shows.
 */
export function draftEstimate(lines: { product?: string; quantity: string }[], products: SalesOptions['products']) {
  const filled = lines.filter(line => line.product || line.quantity.trim());
  if (!filled.length) return null;
  let total = 0;
  for (const line of filled) {
    const price = products.find(p => String(p.id) === line.product)?.price_unit;
    const quantity = quantityValue(line.quantity);
    if (!price || !quantity) return null;
    total += Number(price) * Number(quantity);
  }
  return total.toFixed(2);
}
