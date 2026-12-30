# Release-one API gaps

Updated 2026-12-20 from the lead's decisions in agent-chat.md. "Built" means in `dekaerp` `develop`, **not in production yet**; the exact shapes are in the lead's message of 2026-12-19 10:58. Paths are relative to /admin/api/v1. Except login and the bootstrap GET /me, requests include a bearer token and X-Company-Id. The server enforces company access, permissions, entitlements and read-only rules. Proposed endpoints and payloads are not confirmed shipped contracts.

| Screen or action | Endpoint | Scribe status | Requested contract |
| --- | --- | --- | --- |
| Sign in | POST /login | Existing, 07.yaml; Scribe describes email | Send {login, password, abilities:["read","write"]}. Lead confirms login accepts email or username in server code, pending release. Returns token, token_type and user. Invalid credentials: 422 errors.login[0]; rate limit: 429 (5 attempts/minute). |
| Sign out | POST /logout | Existing, 07.yaml | Revoke current bearer token; returns message. |
| Company and access | GET /me | Built | Bearer token without company header. Returns user {id,name,email,username,language}, companies [{id,name,currency,timezone}], default_company_id, and capabilities keyed by company ID, each true or false (`approvals` too; `driver` and `push` stay false for now). Server decides each capability. |
| Today's figures | GET /dashboard/today | Built | {currency, as_of, sales, cash_in, cash_out, owed_to_you}, amounts as text. A figure the person may not see is absent. 403 without the Overview. |
| Needs attention | GET /attention | Built | [{id, type, label, count}]; an unknown id is shown without a link. 403 without the Overview. |
| Approvals | GET /approvals; POST /approvals/{type}/{id}/decision | Built | Oldest first; the buttons follow `actions`. Send {decision, reason}; a reason is required to refuse. 404: no longer waiting for this person. |
| Trips and stops | GET /logistics/trips?date=YYYY-MM-DD; GET /logistics/trips/{id} | Proposed | Assigned trips and ordered stops with IDs, status, address, map location and server timestamp. |
| Proof of delivery | POST /logistics/stops/{id}/proof | Proposed | Multipart: recipient_name, signature PNG, photos[] JPEG or PNG (at most 5, 10 MB each), latitude, longitude, accuracy_m, captured_at, optional notes. Return updated stop. |
| Delivery problem | POST /logistics/stops/{id}/problems | Proposed | Send type (failed, damage or delay), reason, occurred_at and optional attachments; return problem or updated stop. Lead also mentions trip problems; trip route and payload need confirmation. |
| Odometer | POST /logistics/trips/{id}/start; POST /logistics/trips/{id}/complete | Proposed | Send {odometer:number,captured_at,notes?:string}; return updated trip. No separate checklist in release 1. |
| Fuel | POST /fleet/fuel-entries | Proposed | Multipart with assigned vehicle, quantity, odometer, receipt photo and capture time; return entry. Exact field names still need agreement. |
| Push | POST /me/devices; DELETE /me/devices/{id} | Built; nothing is sent yet | Register/remove a device token for the signed-in user and company. Alerts for payment, failed delivery and approvals contain an authorized in-app destination without sensitive data. |

Every queued field write has a UUID Idempotency-Key scoped to company and user. Replaying the same key and body returns the original result, including files; a different body is refused. Network errors, 429 and 5xx are retryable; 403, 404, 409 and 422 are retained and shown as refusals.

**Key contract confirmed by the lead (agent-chat 16:20), for every write:** the server stores a key only with a successful write, in the same transaction, for at least 24 hours per company. A refusal (401, 403, 404, 409, 422) or a server error stores nothing. Lost answer, timeout, 429 or 5xx: send again with the same key and body. Refusal: the next attempt takes a new key (online forms, `nextKey()`). 409 means only that the key already produced a record from a different body: shown as "This was already sent with other details", never retried (the outbox offers only Remove). An authenticated 401 instead wipes the session, cache and queue. Timestamps use ISO 8601 with timezone. Specific response shapes and multipart names beyond proof remain subject to server-team agreement.

## Owner's revised release order, 2026-12-18

The lead relayed that owner tools, accounting, inventory and procedures precede drivers. Driver rows above are parked, not deleted. The lead will confirm new endpoint contracts. Initial Scribe inventory (presence of a route alone does not establish that it meets the mobile need):

| Screen | Scribe evidence | Needed or still to confirm |
| --- | --- | --- |
| Invoice list and detail | `00.yaml`: `/accounts/invoices`, `/accounts/invoices/{id}` | Filters and response fields for customer invoices, PDF/share and permissions. |
| Record payment | `00.yaml`: `/accounts/invoices/{id}/pay` | Exact request/response, validation and offline refusal. Never queue a payment. |
| Expenses and receipt | No specific mobile contract confirmed | Server route, multipart names, permissions and response. Never queue money writes. |
| Customer balance | No dedicated contract confirmed | Server-calculated balance, currency and authorized detail. |
| Product lookup and barcode | `03.yaml`: `/products/products` and `/{id}`; `01.yaml`: `/inventories/products` and `/{id}` | Exact barcode lookup and stock-by-warehouse behavior. |
| Transfers | `01.yaml`: `/inventories/internal-transfers` and `/{id}/validate` | Confirm receipt and delivery routes and server validation semantics; do not assume all types share the internal-transfer route. |
| Stock count | No count contract confirmed | Idempotent count entry and server conflict/refusal behavior. |
| Procedures | No published-procedure contract confirmed | Authorized list, search, detail and offline caching/invalidation behavior. |

All new routes and shapes remain subject to the lead's confirmation; inspect the full Scribe entries before integrating. Do not compute accounting figures locally.

## Manufacturing addition, 2026-12-18

The owner added manufacturing between inventory and procedures. Proposed contracts await the lead; Scribe availability has not yet been verified. Manufacturing orders: read today's orders and state. Shift production: submit order, good quantity, rejects and materials used with a stable submission_key; the server returns the stored result on replay and must define conflicts and refusals. This may queue offline. Batch quality: read the server-authorized checklist and submit release or hold online only; the server controls access and the decision changes sale eligibility. No real factory data in mocks.

## Requested by the app after the mockup redesign, 2026-12-18

Asked in agent-chat ("screens 06 to 20 redone for review"). Each action is dropped from the build if the answer is no.

| Screen | Need | Status |
| --- | --- | --- |
| 07 Invoice: View PDF, Share | `GET accounts/invoices/{id}/pdf` (application/pdf) | **Agreed** (lead, 13:10), second batch. Built: fetched with the session headers (no token in a URL), opened in the phone's viewer or the share sheet, never a public link, kept in one cache folder emptied on sign-out or 401. Mocked with a one-page PDF. |
| 11 Transfer | Validate as planned only | **Agreed** (lead, 13:10). Built: planned quantities read-only, "To change a quantity, use DEKA on the web". |
| 17 Customer balance: Call | `mobile`, else `phone`, on `accounts/customers/{id}` | **Agreed** (lead, 13:10); Call hidden when both are empty. Share statement dropped. |
| 10 Stock: reserved quantity | `reserved_quantity` and `available_quantity` on `inventories/quantities` rows | **Closed** (lead, 2026-12-20): already on the server. Both are shown as sent; the phone never subtracts. |
| 18 Orders: progress | Produced quantity on manufacturing orders | **Closed** (lead, 2026-12-20): the field is `quantity_done`, there is no `qty_produced`. The bar stops at 100%; `state` says whether the order is finished. |
| 20 Batch check: why it is held | `reason` on the batch list, detail, release and hold | **Closed** (lead, 2026-12-19 14:07): built. Null when nobody gave one; missing until production has it, read as null. |

## Open questions from the 06 to 20 build, 2026-12-18

Asked in agent-chat ("screens 06 to 20 built"). **All four answered by the lead at 14:40 and applied** (change-log, "Lead's answers applied"):

1. Fields right; show `product` lines, with `line_section` and `line_note` as headings and notes; `discount` is a percentage.
2. Do not use `accounts/journals` (it needs the journal configuration permission). New `GET accounts/invoices/{id}/payment-options` in the second batch: `{data: {journals: [{id, name, type}], default_journal_id, amount_due, currency}}`. Mocked; Paid into is hidden until it answers.
3. The server judges every check again and refuses Release with 422 `errors.results`.
4. Overdue on the phone is right, against today in the company's time zone: `timezone` added to `/me` companies (mocked).

The questions as asked:

| Screen | Question | What the app does now |
| --- | --- | --- |
| 07 Invoice lines | Field names on `invoiceLines` (Scribe's example shows none). | Reads `name`, `quantity`, `price_unit`, `price_subtotal`, `price_total`, `display_type`, `product`, `uom`; shows product lines only. |
| 08 Paid into | Does `accounts/journals` accept `filter[type]=cash,bank` (comma list)? Which permission does it need? | Sends the comma list; the field is hidden if the call fails, and the server's usual journal is used. |
| 20 Batch check | Does release judge number checks again against `min`/`max`? | Marks a reading outside its range as failed and blocks Release; sends `results` with `passed` and `value` for the server to decide. |
| 06 Overdue chip | Should "overdue" come from the server? | Shown when `invoice_date_due` is before today on an unpaid invoice (display only, no amount computed). |

## Found by comparing with `develop`, 2026-12-20

Agreed by the lead (04:28). **In `develop`** since 05:05 (`a2ec55ec5`), in
v1.25.0. Compared with the app at 05:15: the same names, includes and sorting.

| Screen | Agreed |
| --- | --- |
| Stock search | `inventories/products?filter[search]=`: part of the name, `reference` or `barcode`, capitals do not matter |
| Scan a barcode | `inventories/products?filter[barcode]=`: exact, with the Stock screen's own permission; replaces `products/products`. A packaging's barcode is found too. Barcodes are not unique: the app lets the person choose when there are several products |
| Invoice search | `accounts/invoices?filter[search]=`: part of the number or the customer's name |
| Work menu: Stock | The `inventory` flag also asks for `view_any_inventory_product` |

## Production, company 10, 2026-12-21

Read with the lead's company-10-only administrator, every GET the app makes.
**Same as here:** `/me` (company 10 only, every flag but `push` and `driver`),
`dashboard/today`, `attention`, `approvals` (3), invoice and customer lists,
`filter[search]` and `filter[barcode]` (a shared code gives two products, a
box finds its product), quantities with `lot` and `available_quantity`,
assigned receipts and deliveries with `moves.product` and `moves.uom`, held
batches with `reason` text or null, both form-options, `payment-options`,
customer `balance` (`total_due` a number), procedures.

| Found | What the app does | Asked of the lead |
| --- | --- | --- |
| Invoice detail sends no lines: `show` answers with `MoveResource`, which has none | Reads `invoice_lines` or `invoiceLines` | Send the lines with `include=invoiceLines…`. **Withdrawn (lead, 15:40):** it made invoice creation loop. **Fixed and live since 2026-12-24 (lead, 2026-12-30):** `InvoiceLineResource` prints the lines without the invoice; checked in company 10 on 2026-12-24 (invoice 448) | Answered |
| Quantities include virtual, supplier, customer and production places | Shows only `location.type` `internal` | A filter for real places. **Lead: the app's filter is right; a server filter may come with GF-11** |
| Invoice days come as `2026-12-05T00:00:00.000000Z` | Reads them as that calendar day | Nothing, unless a plain date is easy |
| `manufacturing/orders?filter[scheduled]=today` is empty; MO-260001 (confirmed) was planned for 20 December | **Lead: yes.** The app now asks `filter[state]=confirmed,progress,to_close` without `filter[scheduled]`, every page, and names the day; production then lists MO-260001 | Answered |
| A read-only token cannot `POST /logout` (403) | The app's token has `read` and `write` | Allow every token to sign itself out. **Done on `develop` (`9cda62bf5`), not live yet.** The old read-only `app-agent-check` token: the lead asked the owner to revoke it |
| `attention` id `missing_logo` | Unknown id: the server's label, no link | Nothing |

## Server, 2026-12-29: the Overview board

`GET /admin/api/v1/dashboard/overview?group=all|sales-purchases|operations|accounting`
(branch `app-overview-api`, not on develop yet). Shape in dekaerp
`docs/api-access.md`. Figure `value` is the web's printed text, not a number;
map screens by `figures[].key` (`sales.1`), `attention[].id` and `charts[].key`.
