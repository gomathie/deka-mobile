// Why: a push payload is outside data. It may only pick one of the app's own
// screens with a numeric id; it never carries a URL the app would open, and
// never customer names or amounts (plan MA-D9). Unknown payloads open Home.
// The shape is the lead's (2026-12-31): `{type, id}`, type one of approval,
// trip, payment, booking, id the record id as a string. The screen it opens
// fetches the record again: the push body is never shown as the record.
export type PushData = { type?: unknown; id?: unknown; approval_type?: unknown; company_id?: unknown };

const APPROVAL_TYPES = ['vehicle_booking', 'expense', 'purchase_order'];

function numericId(value: unknown) {
  const id = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  return typeof id === 'number' && Number.isInteger(id) && id > 0 ? id : undefined;
}

export function routeForPush(data: PushData | undefined): string {
  if (!data) return '/';
  const id = numericId(data.id);
  switch (data.type) {
    case 'approval':
      // `{type, id}` alone does not say which kind of approval: open the list,
      // or the record itself if the server ever adds the kind.
      if (id && typeof data.approval_type === 'string' && APPROVAL_TYPES.includes(data.approval_type))
        return `/approvals/${data.approval_type}/${id}`;
      return '/approvals';
    case 'trip':
      return id ? `/trip/${id}` : '/trips';
    case 'booking':
      return id ? `/booking/${id}` : '/bookings';
    case 'payment':
      // The id is the payment's, and the app opens invoices, not payments:
      // the invoices list (asked of the lead, 2026-12-31).
      return '/invoices';
    default:
      return '/';
  }
}

/** A notification for another company must not open that company's record here. */
export function pushMatchesCompany(data: PushData | undefined, company: number | undefined) {
  const target = numericId(data?.company_id);
  return target === undefined || target === company;
}
