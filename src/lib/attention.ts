import type { ThemeColor } from '@/constants/theme';

import type { AttentionItem } from './api';

type Look = { bg: ThemeColor; fg: ThemeColor; words?: string; href?: string };

// Short words for the tiles, in the app's own seven languages. The ids are the
// server's (lead, 2026-12-19 10:58). Written out so the text test sees them.
const WORDS: Record<string, string> = {
  overdue_invoices: 'home.attention.overdue_invoices',
  draft_invoices: 'home.attention.draft_invoices',
  overdue_bills: 'home.attention.overdue_bills',
  bills_due_soon: 'home.attention.bills_due_soon',
  purchase_orders_to_approve: 'home.attention.purchase_orders_to_approve',
  vehicle_bookings_waiting: 'home.attention.vehicle_bookings_waiting',
  transfers_ready: 'home.attention.transfers_ready',
  vehicle_returns_late: 'home.attention.vehicle_returns_late',
  procedures_overdue: 'home.attention.procedures_overdue',
  procedure_notes_open: 'home.attention.procedure_notes_open',
};

const LINKS: Record<string, { area: string; href: string }> = {
  overdue_invoices: { area: 'invoices', href: '/invoices?filter=not_paid' },
  transfers_ready: { area: 'transfers', href: '/transfers' },
  procedures_overdue: { area: 'procedures', href: '/procedures' },
};

/**
 * How one "needs attention" tile looks and where it goes. An id this version
 * does not know shows the server's own label and goes nowhere (lead), and
 * nothing links to an area the person may not open.
 */
export function attentionLook(item: AttentionItem, allowed: string[]): Look {
  const link = item.type === 'approvals' ? { area: 'approvals', href: '/approvals' } : LINKS[item.id];
  const late = /overdue|late/.test(item.id);
  const colours: Pick<Look, 'bg' | 'fg'> = item.type === 'approvals'
    ? { bg: 'header', fg: 'onHeader' }
    : late ? { bg: 'problem', fg: 'onTint' } : { bg: 'surface', fg: 'text' };
  return { ...colours, words: WORDS[item.id], href: link && allowed.includes(link.area) ? link.href : undefined };
}
