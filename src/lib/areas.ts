import type { IconName } from '@/components/icon';

import type { Capabilities } from './session';

type ListKey = 'invoices' | 'approvals' | 'customers' | 'orders' | 'stock' | 'transfers' | 'batches' | 'procedures';

type Shown = { icon: IconName; shown: (access: Capabilities) => boolean };

export type Area = Shown & {
  /** The screen's file name under (tabs), and its name in `tabs.*`. */
  key: ListKey;
  active: IconName;
  /** Names of the saved reads this screen shows, refreshed when it is opened again. */
  reads: string[];
};

// Order matters: the first one a person may use has its own menu in the
// bottom bar (owner, 2026-12-19: five menus, one of them Work).
export const AREAS: Area[] = [
  { key: 'invoices', icon: 'receipt-outline', active: 'receipt', shown: a => a.accounting === true, reads: ['invoices'] },
  { key: 'approvals', icon: 'checkmark-done-circle-outline', active: 'checkmark-done-circle', shown: a => Boolean(a.approvals?.length), reads: ['approvals'] },
  { key: 'customers', icon: 'people-outline', active: 'people', shown: a => a.accounting === true, reads: ['customers', 'customer', 'balance', 'customer-invoices'] },
  { key: 'orders', icon: 'water-outline', active: 'water', shown: a => a.manufacturing === true, reads: ['orders'] },
  { key: 'stock', icon: 'barcode-outline', active: 'barcode', shown: a => a.inventory === true, reads: ['products'] },
  { key: 'transfers', icon: 'swap-horizontal-outline', active: 'swap-horizontal', shown: a => a.transfers === true, reads: ['transfers'] },
  { key: 'batches', icon: 'flask-outline', active: 'flask', shown: a => a.quality_check === true, reads: ['batches'] },
  { key: 'procedures', icon: 'book-outline', active: 'book', shown: a => a.procedures === true, reads: ['procedures'] },
];

// Not a list but a form, so it is a tile in Work and never a menu.
const EXPENSE: Shown & { key: 'expenses' } = { key: 'expenses', icon: 'camera-outline', shown: a => a.expenses === true };

/** What this person may open: every tile of Work, and the one area with its own menu. The server still decides. */
export function splitAreas(access: Capabilities) {
  return {
    bar: AREAS.find(area => area.shown(access)),
    areas: [...AREAS, EXPENSE].filter(area => area.shown(access)),
  };
}

export type NewAction = { key: 'payment' | 'expense' | 'production' | 'count'; icon: IconName; href: '/invoices?filter=not_paid' | '/expense' | '/orders' | '/stock' };

const NEW_ACTIONS: (NewAction & { shown: (access: Capabilities) => boolean })[] = [
  // A payment, a count and a shift each belong to a record, so these open the
  // list to choose it from; the form itself is one tap further.
  { key: 'payment', icon: 'cash-outline', href: '/invoices?filter=not_paid', shown: a => a.accounting === true && a.payments === true },
  { key: 'expense', icon: 'camera-outline', href: '/expense', shown: a => a.expenses === true },
  { key: 'production', icon: 'water-outline', href: '/orders', shown: a => a.manufacturing === true },
  { key: 'count', icon: 'clipboard-outline', href: '/stock', shown: a => a.inventory === true && a.stock_count === true },
];

/** What the "New" button in the middle of the bar offers this person. */
export function newActions(access: Capabilities): NewAction[] {
  return NEW_ACTIONS.filter(action => action.shown(access));
}
