import type { Href } from 'expo-router';

import type { IconName } from '@/components/icon';

import type { Capabilities } from './session';

type ListKey = 'invoices' | 'approvals' | 'customers' | 'orders' | 'stock' | 'transfers' | 'batches' | 'procedures' | 'loading' | 'money' | 'trips' | 'bookings';

type Shown = { icon: IconName; shown: (access: Capabilities) => boolean };

export type Area = Shown & {
  /** The screen's file name under (tabs), and its name in `tabs.*`. */
  key: ListKey;
  active: IconName;
  /** Names of the saved reads this screen shows, refreshed when it is opened again. */
  reads: string[];
};

export type AnyArea = Area | (Shown & { key: 'expenses' | 'gateSale' | 'invoiceWaiting' | 'handover' | 'dayClose' | 'differences' | 'shifts' });

// Order matters: the first one a person may use has its own menu in the
// bottom bar (owner, 2026-12-19: five menus, one of them Work).
const ALL: AnyArea[] = [
  { key: 'invoices', icon: 'receipt-outline', active: 'receipt', shown: a => a.accounting === true, reads: ['invoices'] },
  { key: 'approvals', icon: 'checkmark-done-circle-outline', active: 'checkmark-done-circle', shown: a => a.approvals === true, reads: ['approvals'] },
  { key: 'customers', icon: 'people-outline', active: 'people', shown: a => a.accounting === true, reads: ['customers', 'customer', 'balance', 'customer-invoices'] },
  { key: 'expenses', icon: 'camera-outline', shown: a => a.expenses === true },
  { key: 'orders', icon: 'water-outline', active: 'water', shown: a => a.manufacturing === true, reads: ['orders'] },
  { key: 'stock', icon: 'barcode-outline', active: 'barcode', shown: a => a.inventory === true, reads: ['products'] },
  { key: 'transfers', icon: 'swap-horizontal-outline', active: 'swap-horizontal', shown: a => a.transfers === true, reads: ['transfers'] },
  { key: 'batches', icon: 'flask-outline', active: 'flask', shown: a => a.quality_check === true, reads: ['batches'] },
  { key: 'procedures', icon: 'book-outline', active: 'book', shown: a => a.procedures === true, reads: ['procedures'] },
  // Gate duties come last, so they take the bar's place only on a phone with
  // no other area: a loader or a guard opens straight on their duty (plan §11).
  { key: 'loading', icon: 'bus-outline', active: 'bus', shown: a => a.gate_loading === true, reads: ['gate-sales'] },
  { key: 'money', icon: 'cash-outline', active: 'cash', shown: a => a.gate_collections === true, reads: ['gate-collections'] },
  // The driver's duty (plan M3, unparked 2026-12-22): today's trips, last like the gate duties.
  { key: 'trips', icon: 'navigate-outline', active: 'navigate', shown: a => a.driver === true, reads: ['trips', 'trip'] },
  // Fleet booking (lead's contract, 2026-12-22): anyone the server lets book a company vehicle.
  { key: 'bookings', icon: 'car-outline', active: 'car', shown: a => a.fleet_booking === true, reads: ['bookings', 'booking'] },
  // Office duties at the gate are forms, like an expense: tiles in Work, never a menu.
  { key: 'gateSale', icon: 'storefront-outline', shown: a => a.gate_sale === true },
  { key: 'invoiceWaiting', icon: 'document-text-outline', shown: a => a.invoice_waiting === true },
  { key: 'handover', icon: 'wallet-outline', shown: a => a.handover === true },
  { key: 'shifts', icon: 'layers-outline', shown: a => a.materials === true || a.bagger_register === true },
  { key: 'dayClose', icon: 'moon-outline', shown: a => a.day_close === true },
  { key: 'differences', icon: 'scale-outline', shown: a => a.differences === true },
];

/** Adding an expense is a form, not a list, so it is a tile in Work and never a menu. */
const FORMS = { expenses: '/expense', gateSale: '/gate/sell', invoiceWaiting: '/gate/waiting', handover: '/gate/handover', shifts: '/gate/shifts', dayClose: '/gate/day', differences: '/gate/differences' } as const;
const isList = (area: AnyArea): area is Area => !(area.key in FORMS);
export const AREAS = ALL.filter(isList);

export const areaHref = (area: AnyArea): Href => (isList(area) ? `/${area.key}` : FORMS[area.key]);

/** What this person may open: every tile of Work, and the one area with its own menu. The server still decides. */
export function splitAreas(access: Capabilities) {
  return {
    bar: AREAS.find(area => area.shown(access)),
    areas: ALL.filter(area => area.shown(access)),
  };
}

export type NewAction = { key: 'payment' | 'expense' | 'production' | 'count' | 'gateSale' | 'quotation'; icon: IconName; href: '/invoices?filter=not_paid' | '/expense' | '/shift' | '/stock' | '/gate/sell' | '/sale' };

const NEW_ACTIONS: (NewAction & { shown: (access: Capabilities) => boolean })[] = [
  // A payment and a count belong to a record, so these open the list to choose
  // it from. A shift does not: the server makes its own order (lead, 10:58).
  { key: 'payment', icon: 'cash-outline', href: '/invoices?filter=not_paid', shown: a => a.accounting === true && a.payments === true },
  { key: 'expense', icon: 'camera-outline', href: '/expense', shown: a => a.expenses === true },
  { key: 'production', icon: 'water-outline', href: '/shift', shown: a => a.manufacturing === true },
  { key: 'count', icon: 'clipboard-outline', href: '/stock', shown: a => a.inventory === true && a.stock_count === true },
  { key: 'gateSale', icon: 'storefront-outline', href: '/gate/sell', shown: a => a.gate_sale === true },
  // A quotation may be started without a connection (plan MA-A4); the server confirms it later, online.
  { key: 'quotation', icon: 'document-outline', href: '/sale', shown: a => a.sales === true },
];

/** What the "New" button in the middle of the bar offers this person. */
export function newActions(access: Capabilities): NewAction[] {
  return NEW_ACTIONS.filter(action => action.shown(access));
}
