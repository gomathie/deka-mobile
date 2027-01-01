// Every server call the app makes, in one place. Shapes follow the lead's
// contracts in docs/agent-chat.md (2026-12-18); those marked "provisional"
// in docs/api-gaps.md may still change when the server endpoint lands.
// Amounts arrive as the server computed them (often decimal strings) and are
// only displayed, never added up here.
import type { Session } from './session';
import { isStockPlace } from './stock';

export type Page<T> = {
  data: T[];
  links?: { next: string | null };
  meta?: { current_page: number; last_page: number; total?: number };
};
export type One<T> = { data: T };

// ---- Owner home ---------------------------------------------------------

/** A figure the person may not see is left out by the server; the whole answer is 403 without the Overview. */
export type TodayFigures = {
  currency: string;
  as_of: string;
  sales?: string | null;
  cash_in?: string | null;
  cash_out?: string | null;
  owed_to_you?: string | null;
  /**
   * The owner's dashboard at a glance (owner, 2026-12-26): each block is left
   * out when the person may not see it, like the figures above. Names proposed
   * to the lead in agent-chat; quantities and money are strings, counts numbers.
   */
  yesterday?: { sales?: string | null; cash_in?: string | null; cash_out?: string | null } | null;
  factory?: { produced: DayPair; uom: string; stock: string; held_batches: number } | null;
  gate?: { sales: DayPair; loads: DayPair; waiting_invoice: number; money_held: string } | null;
  trips?: { on_road: number; delivered: DayPair; failed: DayPair; vehicles_out: number } | null;
};

/** Today's figure and yesterday's, to see at a glance whether today is good or bad (owner, 2026-12-26). */
export type DayPair = { today: string | number; yesterday: string | number | null };

/** `type` is 'approvals' for decisions waiting, otherwise the same as `id` (lead, 2026-12-19). */
export type AttentionItem = { id: string; type: string; label: string; count: number };

export type ApprovalType = 'vehicle_booking' | 'expense' | 'purchase_order';
export type Approval = {
  id: number;
  type: ApprovalType;
  title: string;
  requested_by: string;
  requested_at: string;
  amount?: string | null;
  currency?: string | null;
  summary?: string | null;
  state?: string;
  /** Vehicle bookings only. */
  starts_at?: string | null;
  ends_at?: string | null;
  /** The buttons to draw: a booking with no vehicle chosen offers only `refuse`. */
  actions: ('approve' | 'refuse')[];
};

// ---- Accounting ----------------------------------------------------------

export type Invoice = {
  id: number;
  name: string;
  state: string;
  payment_state: string;
  invoice_partner_display_name: string | null;
  partner_id: number | null;
  invoice_date: string | null;
  invoice_date_due: string | null;
  amount_total: string;
  amount_residual: string;
  currency?: { id: number; name: string } | null;
  partner?: { id: number; name: string } | null;
  /** With include=invoiceLines.product,invoiceLines.uom; field names confirmed by the lead (14:40). */
  invoice_lines?: InvoiceLine[];
  /** The same lines under the server resource's own name (production, 2026-12-21). */
  invoiceLines?: InvoiceLine[];
};

export type InvoiceLine = {
  id: number;
  name: string | null;
  display_type?: string | null;
  quantity: string | number;
  price_unit: string | number;
  price_subtotal?: string | null;
  price_total?: string | null;
  /** A percentage (lead, 14:40). */
  discount?: string | number | null;
  product?: { id: number; name: string } | null;
  uom?: { name: string } | null;
};

/** Customer invoices only (lead, 13:10): the server filters out_invoice. */
export type PaymentFilter = 'all' | 'not_paid' | 'paid';

// `phone` and `mobile` are in the customer response (lead, 13:10); Call uses mobile, else phone.
export type Customer = { id: number; name: string; email?: string | null; phone?: string | null; mobile?: string | null; city?: string | null };
export type CustomerBalance = { customer_id: number; currency: string; total_due: string | number; overdue: string | number; oldest_due_date: string | null };

/** The same rule as the web Record payment; the default is the person's last-used way. */
export type PaymentOptions = {
  journals: { id: number; name: string; type: string }[];
  default_journal_id: number | null;
  amount_due: string;
  currency: string;
};

export type Option = { id: number; name: string; code?: string | null };
export type ExpenseFormOptions = {
  journals: Option[];
  accounts: Option[];
  taxes: Option[];
  currencies: Option[];
  defaults?: { currency_id?: number; journal_id?: number; account_id?: number };
};

// ---- Inventory -----------------------------------------------------------

export type Product = { id: number; name: string; reference?: string | null; barcode?: string | null; uom?: { name: string } | null };
export type StockQuantity = {
  id: number;
  quantity: number;
  reserved_quantity: number;
  /** What is free to use, worked out by the server; the phone never subtracts (lead, 2026-12-20). */
  available_quantity?: number;
  /** Null or 0 when nobody counted: only `inventory_quantity_set` tells a real count of zero apart. */
  counted_quantity: number | null;
  inventory_quantity_set: boolean;
  updated_at: string;
  product?: { id: number; name: string } | null;
  /** `type` 'internal' is a real place; production also sends virtual ones (see `isStockPlace`). */
  location?: { id: number; name: string; full_name?: string | null; type?: string | null } | null;
  /** One row for each lot, so one place can come more than once. */
  lot?: { id: number; name: string } | null;
};

export type TransferKind = 'receipts' | 'deliveries' | 'internal-transfers';
export const TRANSFER_KINDS: TransferKind[] = ['receipts', 'deliveries', 'internal-transfers'];
export type TransferMove = { id: number; product_id: number; product?: { id: number; name: string } | null; product_uom_qty: number; quantity: number; uom?: { name: string } | null };
export type Transfer = {
  id: number;
  name: string;
  state: string;
  origin: string | null;
  scheduled_at: string | null;
  partner?: { id: number; name: string } | null;
  source_location?: { id: number; name: string; full_name?: string | null } | null;
  destination_location?: { id: number; name: string; full_name?: string | null } | null;
  moves?: TransferMove[];
};

// ---- Manufacturing -------------------------------------------------------

export type ManufacturingOrder = {
  id: number;
  reference: string;
  /** Null when the server cannot give the product; the order is still listed. */
  product: { id: number; name: string } | null;
  quantity: number;
  quantity_done: number;
  uom: string | null;
  state: string;
  scheduled_at: string;
};

export type ShiftComponent = { product_id: number; name: string; uom: string; needs_lot: boolean; lots: { id: number; name: string }[] };
export type ShiftProduct = { id: number; name: string; uom: string; components: ShiftComponent[] };
export type ShiftFormOptions = { shift_names: string[]; products: ShiftProduct[] };

/** A shift names a product, not an order: the server makes its own order (lead, 2026-12-19). */
export type ShiftInput = {
  submission_key: string;
  product_id: number;
  /** Y-m-d, not in the future. */
  produced_on: string;
  shift_name: string;
  /** More than 0. */
  good_quantity: number;
  rejected_quantity: number;
  /** Every component of the product, each with 0 or more. */
  materials: { product_id: number; quantity: number }[];
  film_lot_id?: number;
  notes?: string;
};

export type BatchCheck = { id: string; label: string; kind: string };
export type BatchRow = {
  lot: { id: number; name: string; product?: string | null };
  quality_state: string;
  /**
   * What a person wrote at the newest decision. Null when nobody wrote one,
   * so a held batch without it was never checked. Missing until production
   * has the field: read as null (lead, 2026-12-19 14:07).
   */
  reason?: string | null;
  produced_at?: string | null;
};
export type Batch = BatchRow & { checks: BatchCheck[] };
export type CheckResult = { check_id: string; passed: boolean };

// ---- Procedures ----------------------------------------------------------

export type ProcedureSummary = { id: number; title: string; folder: string | null; version: string | number; published_at: string };
export type Attachment = { name: string; size: number; url?: string };
export type Procedure = ProcedureSummary & { body_html: string; attachments: Attachment[] };

/**
 * Attachment links are short-lived signed URLs. They are never kept for
 * offline reading: the saved copy holds the text and the file names only,
 * and a file is opened by asking the server for a fresh link.
 */
export function procedureWithoutLinks<R extends { data: Procedure }>(response: R): R {
  return { ...response, data: { ...response.data, attachments: response.data.attachments.map(({ url: _url, ...rest }): Attachment => rest) } };
}

// ---- Calls ---------------------------------------------------------------

function query(params: Record<string, string | number | undefined | null>) {
  const parts = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key).replace(/%5B/g, '[').replace(/%5D/g, ']')}=${encodeURIComponent(String(value))}`);
  return parts.length ? '?' + parts.join('&') : '';
}

/**
 * Every row of a list that has no "Show more", page by page: the server
 * sends 15 at a time, and a place that is missing looks like no stock there.
 * Stops after 20 pages, so a wrong answer can never keep the phone asking.
 */
export async function everyPage<T>(fetchPage: (page: number) => Promise<Page<T>>): Promise<{ data: T[] }> {
  const data: T[] = [];
  for (let page = 1; page <= 20; page++) {
    const answer = await fetchPage(page);
    data.push(...answer.data);
    if (page >= (answer.meta?.last_page ?? 1)) break;
  }
  return { data };
}

// "Unpaid" is also what is paid in part: the server compares the state
// exactly, so a part-paid invoice would leave the list while money is owed.
const UNPAID = 'not_paid,partial';

// A manufacturing order that still needs work; `filter[state]` compares exactly.
const UNFINISHED = 'confirmed,progress,to_close';

// Sorted lists end with `id`: rows that share a date or a name have no fixed
// order otherwise, and "Show more" would repeat one and skip another.
export function createApi(session: Session) {
  const get = <T>(path: string) => session.request<T>(path);
  return {
    today: () => get<One<TodayFigures>>('/dashboard/today'),
    attention: () => get<{ data: AttentionItem[] }>('/attention'),
    approvals: () => get<{ data: Approval[] }>('/approvals'),
    decide: (type: ApprovalType, id: number, decision: 'approve' | 'refuse', reason: string, key: string) =>
      session.request<One<Approval>>(`/approvals/${type}/${id}/decision`, { body: { decision, reason: reason || undefined }, key }),

    invoices: (search: string, payment: PaymentFilter = 'all', page = 1) =>
      get<Page<Invoice>>('/accounts/invoices' + query({
        'filter[state]': 'posted', 'filter[search]': search, 'filter[payment_state]': payment === 'all' ? undefined : payment === 'not_paid' ? UNPAID : payment,
        include: 'partner,currency', sort: '-invoice_date,-id', page,
      })),
    customerInvoices: (customerId: number, page = 1) =>
      get<Page<Invoice>>('/accounts/invoices' + query({ 'filter[state]': 'posted', 'filter[partner_id]': customerId, 'filter[payment_state]': UNPAID, include: 'currency', sort: '-invoice_date,-id', page })),
    invoice: (id: number) => get<One<Invoice>>(`/accounts/invoices/${id}` + query({ include: 'partner,currency,invoiceLines.product,invoiceLines.uom' })),
    // The invoice as the customer receives it (lead, 13:10; second batch).
    invoicePdf: (id: number) => session.file(`/accounts/invoices/${id}/pdf`),
    // Where this person may receive a payment for this invoice (lead, 14:40;
    // second batch). Not accounts/journals: that needs the journal
    // configuration permission and lists journals the payment rules refuse.
    paymentOptions: (id: number) => get<One<PaymentOptions>>(`/accounts/invoices/${id}/payment-options`),
    // Money is never queued: this call is made only online, from the form.
    pay: (id: number, input: { amount: string; payment_date: string; journal_id?: number; communication?: string }, key: string) =>
      session.request<One<Invoice>>(`/accounts/invoices/${id}/pay`, { body: input, key }),
    customers: (search: string, page = 1) => get<Page<Customer>>('/accounts/customers' + query({ 'filter[name]': search, sort: 'name,id', page })),
    customer: (id: number) => get<One<Customer>>(`/accounts/customers/${id}`),
    balance: (id: number) => get<One<CustomerBalance>>(`/accounts/customers/${id}/balance`),
    expenseOptions: () => get<One<ExpenseFormOptions>>('/invoices/expenses/form-options'),
    createExpense: (form: FormData, key: string) => session.request<One<{ id: number }>>('/invoices/expenses', { body: form, key }),

    // `search` finds part of the name, the reference or the barcode (lead, 2026-12-20 04:28).
    searchProducts: (text: string, page = 1) => get<Page<Product>>('/inventories/products' + query({ 'filter[search]': text, include: 'uom', sort: 'name,id', page })),
    // Not products/products: that needs a second permission a storekeeper may not have.
    productByBarcode: (code: string) => get<{ data: Product[] }>('/inventories/products' + query({ 'filter[barcode]': code, include: 'uom' })),
    product: (id: number) => get<One<Product>>(`/inventories/products/${id}` + query({ include: 'uom' })),
    quantities: async (productId: number) => {
      const all = await everyPage(page => get<Page<StockQuantity>>('/inventories/quantities' + query({ 'filter[product_id]': productId, include: 'product,location,lot', sort: 'id', page })));
      return { data: all.data.filter(isStockPlace) };
    },
    countPath: (quantityId: number) => `/inventories/quantities/${quantityId}`,

    transfers: (kind: TransferKind, page = 1) =>
      get<Page<Transfer>>(`/inventories/${kind}` + query({ 'filter[state]': 'assigned', include: 'partner,sourceLocation,destinationLocation', sort: 'scheduled_at,id', page })),
    // moves.product and moves.uom are allowed today (lead, 13:10).
    transfer: (kind: TransferKind, id: number) =>
      get<One<Transfer>>(`/inventories/${kind}/${id}` + query({ include: 'partner,sourceLocation,destinationLocation,moves.product,moves.uom' })),
    // Validate as planned only in release 1 (lead, 13:10): no corrected quantities are sent.
    validate: (kind: TransferKind, id: number, key: string) =>
      session.request<One<Transfer>>(`/inventories/${kind}/${id}/validate`, { body: {}, key }),

    // Today's work is every unfinished order, also one planned for an earlier
    // day: an order started yesterday and not done is still on the floor (lead,
    // 2026-12-21 15:10). The server sorts them earliest first.
    orders: () => everyPage(page => get<Page<ManufacturingOrder>>('/manufacturing/orders' + query({ 'filter[state]': UNFINISHED, per_page: 100, page }))),
    shiftOptions: () => get<One<ShiftFormOptions>>('/water-factory/shifts/form-options'),
    shiftPath: '/water-factory/shifts',
    // "held" is the server's word for waiting: a batch is held until someone releases it.
    batches: (page = 1) => get<Page<BatchRow>>('/water-factory/batches' + query({ 'filter[quality_state]': 'held', page })),
    batch: (lotId: number) => get<One<Batch>>(`/water-factory/batches/${lotId}`),
    release: (lotId: number, results: CheckResult[], key: string) =>
      session.request<One<Batch>>(`/water-factory/batches/${lotId}/release`, { body: { results }, key }),
    hold: (lotId: number, reason: string, key: string) =>
      session.request<One<Batch>>(`/water-factory/batches/${lotId}/hold`, { body: { reason }, key }),

    procedures: (search: string) => get<{ data: ProcedureSummary[] }>('/procedures' + query({ 'filter[search]': search })),
    procedure: (id: number) => get<One<Procedure>>(`/procedures/${id}`),

    gateSalesToLoad: () => everyPage(page => get<Page<GateSaleToLoad>>('/water-factory/gate/sales' + query({ 'filter[to_load]': 1, sort: 'id', page }))),
    gateFormOptions: () => get<One<GateFormOptions>>('/water-factory/gate/form-options'),
    /**
     * Lorries seen before. There is no gate/vehicles and none is planned: a
     * vehicle is text (D-GF-14), so the suggestions are the drivers' last
     * vehicles; the drivers' search also matches the vehicle (lead, 2026-12-22).
     */
    gateVehicles: async (search: string): Promise<{ data: GateVehicle[] }> => {
      const drivers = await get<{ data: GateDriver[] }>('/water-factory/gate/drivers' + query({ 'filter[search]': search }));
      return { data: drivers.data.filter(d => d.last_vehicle).map(d => ({ registration: d.last_vehicle!, driver_name: d.name, gate_driver_id: d.id, customer: d.customer, last_loaded_at: d.last_seen_at })) };
    },
    gateDrivers: (search: string) => get<{ data: GateDriver[] }>('/water-factory/gate/drivers' + query({ 'filter[search]': search })),
    /** The buyer's own drivers, most recent first (lead, dekaerp 28a15d5ae): no name to match, so a business buyer finds its drivers too. */
    gateDriversOfBuyer: (customerId: number) => get<{ data: GateDriver[] }>('/water-factory/gate/drivers' + query({ 'filter[customer_id]': customerId })),
    gateSecurityPeople: () => everyPage(page => get<Page<Named>>('/water-factory/gate/security-people' + query({ sort: 'name,id', page }))),
    /** Security's own money, with the server's `total_held` (lead, §8a): the phone adds nothing up. */
    gateCollections: async () => {
      let totalHeld: string | null = null;
      const all = await everyPage(async page => {
        const answer = await get<Page<GateCollection> & { meta?: { total_held?: string } }>('/water-factory/gate/collections' + query({ mine: 1, sort: '-collected_at,id', page }));
        totalHeld ??= answer.meta?.total_held ?? null;
        return answer;
      });
      return { data: all.data, totalHeld };
    },
    gateCustomers: (search: string) => get<{ data: Named[] }>('/water-factory/gate/customers' + query({ 'filter[search]': search })),
    gateQuote: (customerId: number | null, productId: number, quantity: number) =>
      get<One<GateQuote>>('/water-factory/gate/quote' + query({ customer_id: customerId ?? undefined, product_id: productId, quantity })),
    // Online only (protected decision): it makes the order, the invoice and the payment.
    gateSell: (body: unknown, key: string) => session.request<GateSaleWritten>('/water-factory/gate/sales', { body, key }),
    // The office sees every guard's held money (A-GF-4); mine=1 is security's own list.
    heldCollections: () => everyPage(page => get<Page<HeldCollection>>('/water-factory/gate/collections' + query({ 'filter[state]': 'held', sort: 'collected_at,id', page }))),
    // Online only: accepting security's money is when it becomes the company's (A-GF-4).
    /** Loads made without invoice (Route B), oldest first, until the office makes the invoice. */
    waitingLoads: () => everyPage(page => get<Page<WaitingLoad>>('/water-factory/gate/loads' + query({ 'filter[invoice]': 'waiting', sort: 'loaded_at,id', page }))),
    /** Online only: the server invoices the load's own order, so stock does not move twice (plan 13 §6.4). */
    invoiceLoad: (loadId: number, body: unknown, key: string) => session.request<GateSaleWritten>(`/water-factory/gate/loads/${loadId}/invoice`, { body, key }),
    /** The newest open factory day (plan 13 §8a: not the calendar day), every figure from the server. */
    gateDay: () => get<One<FactoryDay>>('/water-factory/days/today'),
    /** Online only: floor count and close; refused while a shift is open (plan 13 §6.6). */
    closeDay: (date: string, body: unknown, key: string) => session.request<One<FactoryDay> & { warnings?: string[] }>(`/water-factory/days/${date}/close`, { body, key }),
    /** Open differences, oldest first: bags, finished water and money (plan 13 §6.7). */
    differences: () => everyPage(page => get<Page<Difference>>('/water-factory/differences' + query({ 'filter[state]': 'open', sort: 'date,id', page }))),
    /** The people a difference may be charged to (lead, 2026-12-21). */
    differencePeople: () => everyPage(page => get<Page<Named>>('/water-factory/people' + query({ sort: 'name,id', page }))),
    /** Online only, decided once: write off with a reason, or charge a person (`charged_user_id`); a second call is 422. */
    decideDifference: (id: number, body: unknown, key: string) => session.request<One<Difference>>(`/water-factory/differences/${id}/decide`, { body, key }),
    /** Lead, 2026-12-22: a decided row goes back to open with a reason; 422 `errors.stock` when the stock has gone since. */
    undoDifference: (id: number, body: { reason: string }, key: string) => session.request<One<Difference>>(`/water-factory/differences/${id}/undo`, { body, key }),
    /** Same body as decide; when refused, the old decision stays. */
    changeDifference: (id: number, body: unknown, key: string) => session.request<One<Difference>>(`/water-factory/differences/${id}/change`, { body, key }),
    // Shift in gate mode (plan 13 §6.1 to §6.3): online only; every figure is the server's.
    openShift: (date: string, body: unknown, key: string) => session.request<One<FactoryShift>>(`/water-factory/days/${date}/shifts`, { body, key }),
    factoryShift: (id: number) => get<One<FactoryShift>>(`/water-factory/shifts/${id}`),
    materialOptions: () => get<One<MaterialOptions>>('/water-factory/materials'),
    baggers: () => everyPage(page => get<Page<Named>>('/water-factory/baggers' + query({ 'filter[active]': 1, sort: 'name,id', page }))),
    issueMaterials: (shiftId: number, body: unknown, key: string) => session.request<One<FactoryShift>>(`/water-factory/shifts/${shiftId}/issues`, { body, key }),
    /** One bagger at a time, never the whole list (plan 13 §8a): an older copy on a phone would wipe other lines. */
    saveBaggerLine: (shiftId: number, baggerId: number, body: unknown, key: string) => session.request<One<FactoryShift>>(`/water-factory/shifts/${shiftId}/bagger-lines/${baggerId}`, { method: 'PUT', body, key }),
    saveWaste: (shiftId: number, body: unknown, key: string) => session.request<One<FactoryShift>>(`/water-factory/shifts/${shiftId}/waste`, { method: 'PUT', body, key }),
    submitShift: (shiftId: number, key: string) => session.request<One<FactoryShift> & { warnings?: string[] }>(`/water-factory/shifts/${shiftId}/submit`, { body: {}, key }),
    returnBags: (shiftId: number, body: unknown, key: string) => session.request<One<FactoryShift>>(`/water-factory/shifts/${shiftId}/returns`, { body, key }),
    handover: (body: unknown, key: string) => session.request<One<Handover>>('/water-factory/handovers', { body, key }),
    gateSaleLoadPath: (saleId: number) => `/water-factory/gate/sales/${saleId}/loads`,
    gateLoadPath: '/water-factory/gate/loads',
    gateCollectionPath: '/water-factory/gate/collections',
    /** A gate write sent now, to read the server's warnings; offline it goes to the outbox instead (lib/gate). */
    gateWrite: (path: string, body: unknown, key: string) => session.request<GateWritten>(path, { body, key }),

    // ---- Driver (plan M3; lead's contract, server v1.25.19). Only the
    // driver's own trips: open ones and those finished today; any other trip
    // answers 404. Every write answers the whole trip row again.
    trips: () => get<{ data: Trip[] }>('/logistics/driver/trips'),
    trip: (id: number) => get<One<Trip>>(`/logistics/driver/trips/${id}`),
    /** The paths the driver writes go to; each may wait on the phone (protected decision, driver writes). */
    tripStartPath: (id: number) => `/logistics/driver/trips/${id}/start`,
    tripCompletePath: (id: number) => `/logistics/driver/trips/${id}/complete`,
    stopDeliverPath: (trip: number, stop: number) => `/logistics/driver/trips/${trip}/stops/${stop}/deliver`,
    stopFailPath: (trip: number, stop: number) => `/logistics/driver/trips/${trip}/stops/${stop}/fail`,
    tripProblemPath: (id: number) => `/logistics/driver/trips/${id}/problems`,
    tripFuelPath: (id: number) => `/logistics/driver/trips/${id}/fuel-entries`,
    // Draft sales (plan MA-A4): the server's own sales orders route makes a quotation;
    // it is confirmed, numbered and posted only online, by the server.
    salesOptions: () => get<One<SalesOptions>>('/sales/form-options'),
    draftSalePath: '/sales/orders',

    // ---- Fleet booking (lead's contract, 2026-12-22; server v1.25.16).
    // Online only: not on the owner's offline list.
    bookings: (scope: 'mine' | 'review', page = 1) => get<Page<Booking>>('/fleet/bookings' + query({ 'filter[mine]': scope === 'mine' ? 1 : undefined, 'filter[state]': scope === 'review' ? 'requested' : undefined, page })),
    booking: (id: number) => get<One<Booking>>(`/fleet/bookings/${id}`),
    // booking_id (managers): leave this booking out of the clash check, to choose a car for an approval (lead, 2026-12-22).
    freeVehicles: (from: string, until: string, bookingId?: number) => get<{ data: FreeVehicle[] }>('/fleet/vehicles/free' + query({ from, until, booking_id: bookingId })),
    /** Proposed to the lead: v1.25.20 has no list of free drivers yet; the shape of vehicles/free. */
    freeDrivers: (from: string, until: string, bookingId?: number) => get<{ data: Named[] }>('/fleet/drivers/free' + query({ from, until, booking_id: bookingId })),
    bookingOptions: () => get<One<BookingOptions>>('/fleet/booking-options'),
    requestBooking: (body: unknown, key: string) => session.request<One<Booking>>('/fleet/bookings', { body, key }),
    /** cancel, approve, refuse, reschedule (JSON) and check-out, check-in (multipart with photos). */
    bookingAction: (id: number, action: BookingAction, body: unknown, key: string) => session.request<One<Booking>>(`/fleet/bookings/${id}/${action}`, { body, key }),

    registerDevice: (platform: string, token: string) =>
      session.device<One<{ id: number }>>({ body: { platform, token } }),
    removeDevice: (id: number) => session.device({ method: 'DELETE', id }),
  };
}


// ---- Water factory gate (plan 13 §8a; built against the stand-in server
// until GF-11, owner's go-ahead 2026-12-21). Names follow the agreed §8a.
export type Named = { id: number; name: string };
export type GateSaleToLoad = {
  id: number;
  customer: Named | null;
  product: Named | null;
  /** GF-11: what was sold and what is still to load, both the server's strings; the phone works out nothing. */
  quantity: string;
  remaining: string;
  price_unit?: string;
  driver_name?: string | null;
  gate_driver_id?: number | null;
  registration?: string | null;
  created_at?: string;
  /** "credit" for a customer on the credit list (D-GF-5). */
  payment: 'paid' | 'credit';
};
export type GateVehicle = { registration: string; driver_name: string | null; gate_driver_id: number | null; customer: Named | null; last_loaded_at: string | null };
export type GateDriver = { id: number; name: string; phone: string | null; customer: Named | null; last_vehicle: string | null; last_seen_at: string | null };
export type Journal = Named & { type: 'cash' | 'bank' };
/** Lead, §8a confirmed: journals (cash and bank) for the sale, the invoice and the handover. */
export type GateFormOptions = { products: (Named & { uom?: string | null })[]; journals: Journal[] };
export type GateCollection = {
  id: number;
  amount: string;
  currency?: string;
  method: 'cash' | 'mobile_money';
  reference?: string | null;
  collected_by_name?: string | null;
  source?: 'own_phone' | 'reported_by_phone';
  collected_at: string;
  /** Only held or handed over: a short count belongs to the handover, not the row (lead, §8a). */
  state: 'held' | 'handed_over';
  gate_load_id?: number | null;
};
/** GF-11 names; no currency comes with it, so the screen uses the company's. */
export type GateQuote = { price_unit: string; total: string; may_be_on_credit: boolean };
export type GateSaleWritten = { data: { id: number; invoice: { id: number; name: string } | null; payment: 'paid' | 'credit' }; warnings?: string[] };
export type WaitingLoad = {
  id: number; registration: string; driver_name: string | null; customer: Named | null; product: Named;
  /** A string, like every quantity the server sends (lead, 2026-12-21). */
  quantity: string; loaded_at: string; gate_driver_id: number | null;
  /** with_security: security holds money for this load, which pays the invoice at handover (lead, §8a). */
  payment_state: 'unpaid' | 'with_security' | 'paid' | 'on_credit';
};
/** Plan 13 §6.6: the day's figures in bags, all worked out by the server; the phone only shows them. */
export type FactoryDay = {
  date: string; state: 'open' | 'closed'; uom: string;
  /** Strings, like every quantity the server sends (lead, 2026-12-21); difference is floor minus expected, negative when short. */
  opening: string; produced: string; loaded_with_invoice: string; loaded_without_invoice: string; truck_loads: string | null;
  expected_closing: string; floor_count: string | null; difference: string | null;
  open_shifts: Named[]; waiting_for_invoice: number;
  /** Every shift of the day, and the names a new one may take (asked of the lead, 2026-12-21). */
  shifts?: (Named & { state: FactoryShift['state'] })[];
  shift_names?: string[];
};
/** Plan 13 §6.1 to §6.3: quantities are strings; finished, bags used and expected return are the server's. */
export type FactoryShift = {
  id: number; name: string; date: string; state: 'open' | 'submitted' | 'returned';
  issues: { id: number; operator: Named | null; film_rolls: string; film_kg: string; outer_bags: string; issued_at: string }[];
  lines: { bagger: Named; assigned: string; unused: string; finished: string; exchanges: string | null }[];
  waste: string | null;
  figures: { bags_issued: string; finished: string; waste: string; bags_used: string; film_kg: string; expected_return: string };
  bag_check: { expected_return: string; actual_return: string; difference: string } | null;
};
export type MaterialOptions = { film_lots: { id: number; lot: string; kg: string }[]; operators: Named[] };
/** Plan 13 §6.7, names as the lead set them (2026-12-21): bags, finished water and money. */
export type Difference = {
  id: number; kind: 'bags_short' | 'bags_over' | 'water_short' | 'water_over' | 'money_short';
  quantity: string | null; amount: string | null; currency_id?: number | null;
  state: 'open' | 'written_off' | 'charged' | 'replaced';
  /** The business day, the server's words for where it came from, and the suggested person (the money holder; null for bags and water). */
  date: string; source: string; person: Named | null; after_closing: boolean;
  decided_by: Named | null; decided_at: string | null; reason: string | null; charged_to: Named | null;
};
export type HeldCollection = GateCollection & { collected_by: Named | null };
/** GF-11: recorded is what security held, counted is the office's count, difference is recorded minus counted (positive when short). */
export type Handover = { id: number; recorded: string; counted: string; difference: string };
/** What a gate write answers: the stored record, and the server's warnings in words. */
export type GateWritten = { data: { id: number }; warnings?: string[] };

// ---- Driver (plan M3; lead's contract, server v1.25.19). The trip's
// state comes with its label in words; the stop's outcome is its shipment's.
// The actions say what the server allows now; the phone shows only those.
export type TripState = 'planned' | 'assigned' | 'dispatched' | 'in_progress' | 'completed' | 'cancelled';
export type StopState = 'pending' | 'arrived' | 'departed' | 'skipped';
export type Stop = {
  id: number; sequence: number; type: 'pickup' | 'delivery' | 'via'; state: StopState;
  contact_name: string | null; contact_phone: string | null; instructions: string | null;
  planned_arrival_at: string | null; latitude: number | null; longitude: number | null;
  shipment: { id: number; name: string; state: string; customer: string | null; destination: string | null } | null;
  actions: { deliver: boolean; fail: boolean };
};
export type Trip = {
  id: number; name: string; state: TripState; state_label: string;
  planned_start_at: string | null; planned_end_at: string | null;
  actual_start_at: string | null; actual_end_at: string | null;
  vehicle: { id: number; name: string; registration: string } | null;
  stops: Stop[];
  actions: { start: boolean; complete: boolean; fuel: boolean; problem: boolean };
};
export const FUEL_TYPES = ['diesel', 'petrol', 'lpg'] as const;
export const PROBLEM_KINDS = ['breakdown', 'accident', 'damage', 'delay', 'road', 'other'] as const;

// ---- Fleet booking (lead's contract, 2026-12-22; final names the same evening).
// Odometer readings are strings with one decimal; fuel is 0 to 100. The
// buttons follow `actions`; `mine` says the person asked for it.
export type BookingState = 'requested' | 'approved' | 'in_use' | 'returned' | 'refused' | 'cancelled' | 'no_show';
export type BookingAction = 'cancel' | 'approve' | 'refuse' | 'reschedule' | 'check-out' | 'check-in' | 'driver';
export type Booking = {
  id: number; state: BookingState; state_label: string; starts_at: string; ends_at: string;
  purpose: { value: string; label: string }; reason: string; destination: string | null; passengers: number | null; needs_driver: boolean;
  vehicle: { id: number; name: string; registration: string } | null; vehicle_type: Named | null;
  /** The driver named at approval (v1.25.20), only on a booking that needs one. */
  driver: Named | null;
  requester: Named; mine: boolean; decided_at: string | null; decision_note: string | null; created_at: string;
  checked_out_at: string | null; odometer_out: string | null; fuel_out: number | null;
  checked_in_at: string | null; odometer_in: string | null; fuel_in: number | null; damage_reported: boolean; return_note: string | null;
  actions: { cancel: boolean; check_out: boolean; check_in: boolean; approve: boolean; refuse: boolean; reschedule: boolean; driver: boolean };
};
export type FreeVehicle = { id: number; name: string; registration: string };
export type BookingOptions = { purposes: { value: string; label: string }[]; vehicle_types: Named[]; may_request: boolean; may_review: boolean };

// ---- Draft sales (plan MA-A4). Everything needed to start a quotation offline
// comes in one read, kept on the phone. `price_unit` is only a guide: an order
// sent without prices gets the server's price list (plan 09 PL-7).
export type SalesOptions = {
  currency: string;
  payment_terms: Named[];
  default_payment_term_id: number | null;
  customers: Named[];
  products: (Named & { uom: string | null; price_unit: string | null })[];
};

export type Api = ReturnType<typeof createApi>;
