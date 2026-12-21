import type { TFunction } from 'i18next';

import type { StockQuantity } from './api';

/**
 * A real place to keep and count stock. Production also lists the stock of
 * virtual places ("Virtual Locations/Inventory Adjustment" at minus 120,
 * suppliers, customers, production): seen in company 10, 2026-12-21. Shown,
 * they read as stock nobody has, and a count there would be nonsense. A row
 * without a type (an older server) is kept.
 */
export function isStockPlace(row: Pick<StockQuantity, 'location'>) {
  const type = row.location?.type;
  return !type || type === 'internal';
}

/**
 * "Lot: FILM-0071", or nothing for a product without lots. Two lots in one
 * place are two rows with the same place name: without the lot a person
 * counts the wrong one (agreed with the lead, 2026-12-20 04:28).
 */
export function lotLine(t: TFunction, row: Pick<StockQuantity, 'lot'>) {
  return row.lot?.name ? `${t('batches.lot')}: ${row.lot.name}` : undefined;
}
