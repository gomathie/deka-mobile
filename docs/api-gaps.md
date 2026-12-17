# Release-one API gaps

Updated 2026-12-18 from the lead's decisions in agent-chat.md. Paths are relative to /admin/api/v1. Except login and the bootstrap GET /me, requests include a bearer token and X-Company-Id. The server enforces company access, permissions, entitlements and read-only rules. Proposed endpoints and payloads are not confirmed shipped contracts.

| Screen or action | Endpoint | Scribe status | Requested contract |
| --- | --- | --- | --- |
| Sign in | POST /login | Existing, 07.yaml; Scribe describes email | Send {login, password, abilities:["read","write"]}. Lead confirms login accepts email or username in server code, pending release. Returns token, token_type and user. Invalid credentials: 422 errors.login[0]; rate limit: 429 (5 attempts/minute). |
| Sign out | POST /logout | Existing, 07.yaml | Revoke current bearer token; returns message. |
| Company and access | GET /me | Proposed | Bearer token without company header. Returns user {id,name,email,username,locale}, companies [{id,name,currency}], default_company_id, and capabilities keyed by company ID with owner_home, approvals (allowed types), driver and push. Server decides each capability. |
| Today's figures | GET /dashboard/today | Proposed | Authorized sales, cash in, cash out and receivables with currency, period and as-of time; omit unauthorized figures. Server computes them. |
| Needs attention | GET /attention | Proposed | Authorized web Overview items with stable ID, type, label, count and destination. |
| Approvals | GET /approvals; POST /approvals/{type}/{id}/decision | Proposed | Available vehicle booking, expense and purchase order decisions; return type, summary and allowed actions. Send decision (approve or refuse) and reason; return updated item or refusal. |
| Trips and stops | GET /logistics/trips?date=YYYY-MM-DD; GET /logistics/trips/{id} | Proposed | Assigned trips and ordered stops with IDs, status, address, map location and server timestamp. |
| Proof of delivery | POST /logistics/stops/{id}/proof | Proposed | Multipart: recipient_name, signature PNG, photos[] JPEG or PNG (at most 5, 10 MB each), latitude, longitude, accuracy_m, captured_at, optional notes. Return updated stop. |
| Delivery problem | POST /logistics/stops/{id}/problems | Proposed | Send type (failed, damage or delay), reason, occurred_at and optional attachments; return problem or updated stop. Lead also mentions trip problems; trip route and payload need confirmation. |
| Odometer | POST /logistics/trips/{id}/start; POST /logistics/trips/{id}/complete | Proposed | Send {odometer:number,captured_at,notes?:string}; return updated trip. No separate checklist in release 1. |
| Fuel | POST /fleet/fuel-entries | Proposed | Multipart with assigned vehicle, quantity, odometer, receipt photo and capture time; return entry. Exact field names still need agreement. |
| Push | POST /me/devices; DELETE /me/devices/{id} | Proposed | Register/remove a device token for the signed-in user and company. Alerts for payment, failed delivery and approvals contain an authorized in-app destination without sensitive data. |

Every queued field write has a UUID Idempotency-Key scoped to company and user. Replaying the same key and body returns the original result, including files; a different body is refused. Network errors, 429 and 5xx are retryable; 403, 404, 409 and 422 are retained and shown as refusals. An authenticated 401 instead wipes the session, cache and queue. Timestamps use ISO 8601 with timezone. Specific response shapes and multipart names beyond proof remain subject to server-team agreement.
