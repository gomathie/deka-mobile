// Why: a push payload is outside data. It may only pick one of the app's own
// screens with a numeric id; it never carries a URL the app would open, and
// never customer names or amounts (plan MA-D9). Unknown payloads open Home.
export type PushData = { type?: unknown; id?: unknown; approval_type?: unknown; company_id?: unknown };

const APPROVAL_TYPES = ['vehicle_booking', 'expense', 'purchase_order'];

function numericId(value: unknown) {
  const id = typeof value === 'string' ? Number(value) : value;
  return typeof id === 'number' && Number.isInteger(id) && id > 0 ? id : undefined;
}

export function routeForPush(data: PushData | undefined): string {
  if (!data) return '/';
  const id = numericId(data.id);
  switch (data.type) {
    case 'approval_waiting':
      if (id && typeof data.approval_type === 'string' && APPROVAL_TYPES.includes(data.approval_type))
        return `/approvals/${data.approval_type}/${id}`;
      return '/approvals';
    case 'payment_received':
      return id ? `/invoice/${id}` : '/work/invoices';
    case 'delivery_failed':
      // Driver screens are parked (owner, 2026-12-18): open Home's attention list.
      return '/';
    default:
      return '/';
  }
}

/** A notification for another company must not open that company's record here. */
export function pushMatchesCompany(data: PushData | undefined, company: number | undefined) {
  const target = numericId(data?.company_id);
  return target === undefined || target === company;
}
