import type { TFunction } from 'i18next';

import type { StockQuantity } from './api';

/**
 * "Lot: FILM-0071", or nothing for a product without lots. Two lots in one
 * place are two rows with the same place name: without the lot a person
 * counts the wrong one (agreed with the lead, 2026-12-20 04:28).
 */
export function lotLine(t: TFunction, row: Pick<StockQuantity, 'lot'>) {
  return row.lot?.name ? `${t('batches.lot')}: ${row.lot.name}` : undefined;
}
