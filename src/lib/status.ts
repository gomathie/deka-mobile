// Which chip a record shows. The state comes from the server; the app only
// picks the words and colour. "Overdue" is the one judgement made here: an
// unpaid invoice whose due date (from the server) is before today.
import type { BadgeTone } from '@/components/badge';

import type { Invoice } from './api';

export type InvoiceChip = { key: 'paid' | 'not_paid' | 'partial' | 'in_payment' | 'reversed' | 'overdue'; tone: BadgeTone };

export function invoiceChip(invoice: Pick<Invoice, 'payment_state' | 'invoice_date_due'>, today: string): InvoiceChip {
  switch (invoice.payment_state) {
    case 'paid':
      return { key: 'paid', tone: 'success' };
    case 'in_payment':
      return { key: 'in_payment', tone: 'info' };
    case 'reversed':
      return { key: 'reversed', tone: 'neutral' };
  }
  if (invoice.invoice_date_due && invoice.invoice_date_due.slice(0, 10) < today) return { key: 'overdue', tone: 'danger' };
  return { key: invoice.payment_state === 'partial' ? 'partial' : 'not_paid', tone: 'warning' };
}

/** An unpaid amount is left on the invoice (as the server says). */
export function stillOwed(invoice: Pick<Invoice, 'amount_residual' | 'payment_state'>) {
  return invoice.payment_state !== 'paid' && Number(invoice.amount_residual) > 0;
}
