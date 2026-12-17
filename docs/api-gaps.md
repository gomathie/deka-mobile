# Release-one API gaps

Inventory of `.scribe/endpoints/*.yaml` in the sibling `dekaerp` checkout on 2026-12-18. Paths below that are marked **proposed** are requests to the DEKA server team, not existing APIs. All paths are relative to `/admin/api/v1`. Except login, requests need a bearer token and `X-Company-Id`; company discovery needs a server-defined bootstrap exception because the company is not yet selected. The server must apply its own company, entitlement, permission and read-only checks.

| Screen or action | Endpoint | Scribe | Requested contract |
| --- | --- | --- | --- |
| Sign in | `POST /login` | Existing: `07.yaml` | `{email, password, abilities:["read","write"]}`; returns `{token, token_type, user:{id,name,email}}`. Scribe calls the identifier `email`; confirm username support in server implementation. |
| Sign out | `POST /logout` | Existing: `07.yaml` | Bearer token; returns `{message}` and revokes it. |
| Company selection and work areas | `GET /mobile/session` | Proposed | Return `{user, companies:[{id,name}], capabilities}` scoped to the signed-in user. Define bootstrap behavior without `X-Company-Id`; capabilities must come from server permissions and module entitlements per company. |
| Today's figures | `GET /mobile/dashboard` | Proposed | Return server-authorized figures for sales, cash in, cash out and receivables, with currency, period and as-of time. Omit unauthorized figures; do not require client-side calculation. |
| Needs attention | `GET /mobile/attention` | Proposed | Return the web Overview's authorized items with stable ID, type, label, count and destination. |
| Approvals | `GET /mobile/approvals`; `POST /mobile/approvals/{id}/decision` | Proposed | List only decisions available to this user, including type, summary and allowed actions. Decision request `{decision:"approve"|"refuse", reason}`; return updated item or a clear refusal. Cover vehicle bookings, expenses and purchase orders. |
| Trips and stops | `GET /mobile/trips?date=YYYY-MM-DD` | Proposed | Return assigned trips and stops in order with IDs, status, address, coordinates or map link, and server timestamp. |
| Proof of delivery | `POST /mobile/stops/{id}/proof` | Proposed | Idempotent multipart request with recipient name, signature, photos, GPS coordinates and capture time; return updated stop. Specify attachment limits and validation. |
| Delivery problem | `POST /mobile/stops/{id}/problems` | Proposed | Idempotent request `{type:"failed"|"damage"|"delay", reason, occurred_at}` with optional attachments; return updated stop or problem. |
| Vehicle check | `POST /mobile/vehicle-checks` | Proposed | Idempotent request with assigned vehicle/trip, start or end odometer, check details and captured time; return created check. |
| Fuel | `POST /mobile/fuel-entries` | Proposed | Idempotent multipart request with assigned vehicle, quantity, odometer, receipt photo and captured time; return created entry. |
| Push alerts | `POST /mobile/devices`; `DELETE /mobile/devices/{id}` | Proposed | Register/remove a device token for the signed-in user and company. Notifications identify an authorized in-app destination for payment received, delivery failed or approval waiting; avoid sensitive payloads. |

All queued writes need a UUID `Idempotency-Key`, scoped to company and user, with replay returning the original result and mismatched reuse rejected. Define retryable errors separately from permanent validation, permission and conflict refusals; the client must retain and show refusals. Define attachment upload and idempotency together so a retry cannot duplicate files or business records. Timestamps should use ISO 8601 with timezone. These payloads are proposals and require server-team agreement before integration.
