# DEKA mobile app (React Native with Expo)

> **Moved 2026-12-18 (owner: "move and send the mobile plan there in the
> mobile folder").** This file now lives in the app repository and is kept
> up to date here. Paths to `docs/...` in the text below are in `../dekaerp`
> unless they name a file of this repository.

Status: **approved 2026-12-12** (user: "accept all as recommended"):
MA-D1..D9 and MA-Q1..Q5 as answered in section 9. Nothing is built yet;
M0 (server-side API work in this repository) comes first, **when the user
starts the app later in its own repository** (user, 2026-12-12: "ill do
mobile app later in another repo"). Do not start M0 before then.
Asked by the user the same day: "write the Expo plan in docs/planned".

*Stack changed 2026-12-16 (user: "update the mobile app plan. I have decided
to use flutter"):* the app is built in **Flutter (Dart)**, not Expo. Every
other decision (separate repository, one API, offline rules, pilots,
security) is unchanged. The Expo choice below is kept as the record of the
2026-12-12 comparison, marked superseded.

*Stack changed back 2026-12-18 (user: "dont have all the tools for flutter so
we rever back to react native and expo for mobile"):* the app is built in
**React Native with Expo (TypeScript)**, the 2026-12-12 choice. The Flutter
stack in this section is superseded; section 2 below is the stack in force.
Every other decision stands. The agent brief is
`docs/agent-brief.md`.

## 1. Why a native app, and why only for some jobs

The admin panel already works on a phone: one-column dashboards, a menu
drawer, the 13 widest lists trimmed for narrow screens, an installable web
app (manifest and icons), and the public proof-of-delivery page built for
390 px (`docs/completed/mobile-view-plan.md`). A native app does not replace
that. It earns its place only where the browser is weak:

| Job | Why the browser is not enough |
| --- | --- |
| Warehouse: receive, pick, count with a scanner | Camera scanning in a web view is slow and unreliable on cheap Android phones. Warehouses often have patchy Wi-Fi |
| Driver: stops, proof of delivery, photos, signature | No signal on the road. The stop link page needs a connection for every step |
| Approvals and alerts: expense approvals, payments received, overdue invoices | The web app cannot reliably send push notifications, least of all on iOS |
| Owner glance: today's sales, cash, what needs attention | Opening the full panel on a phone to read three numbers is too much |

The first version is therefore a **work app for warehouse staff and drivers,
plus notifications**. It is not a copy of the ERP. Accounting, settings,
reports and configuration stay in the web panel.

## 2. Stack

**In force from 2026-12-18 (user): React Native with Expo, TypeScript
(strict), Expo Router, TanStack Query for server data, built with EAS Build
and patched with EAS Update.** Use the Expo SDK current when the repository
is created and check each package's current version and licence then.

| Need | Package |
| --- | --- |
| Barcode scanning | `expo-camera` (barcode scanning built in) |
| Token storage | `expo-secure-store` (Android Keystore, iOS Keychain) |
| Offline queue and cached lists | `expo-sqlite` |
| Push notifications | `expo-notifications` (FCM on Android, APNs on iOS) |
| Photos, signature, GPS | `expo-image-picker`, `react-native-signature-canvas`, `expo-location` |
| HTTP | `fetch` wrapper (one place adds the token and `X-Company-Id`) |
| Errors | `@sentry/react-native` |
| Languages | `i18next` + `react-i18next`, `expo-localization` (RTL for Arabic) |
| Lint and tests | ESLint, `tsc --noEmit`, Jest with `jest-expo`, React Native Testing Library |

EAS Update replaces only the JavaScript bundle and assets; native modules,
permissions and the Expo SDK version need a store build. In the sections
below, read Flutter package names as their Expo equivalents in this table
(`flutter_secure_storage` = `expo-secure-store`, `sentry_flutter` =
`@sentry/react-native`, Shorebird = EAS Update, `flutter test` /
`flutter analyze` = Jest / ESLint + `tsc`).

*Superseded 2026-12-18 (user went back to Expo), kept as the record:*

**Flutter (Dart, stable channel), go_router, Riverpod for state, built and
released with Codemagic or GitHub Actions; Shorebird for over-the-air
patches.** (User decision, 2026-12-16.)

Packages (check each one's current version and licence when the repository
is created; prefer packages from flutter.dev or a verified publisher):

| Need | Package |
| --- | --- |
| Barcode scanning | `mobile_scanner` |
| Token storage | `flutter_secure_storage` (Android Keystore, iOS Keychain) |
| Offline queue and cached lists | `drift` (SQLite) |
| Push notifications | `firebase_messaging` (FCM on Android, APNs through FCM on iOS) |
| Photos, signature, GPS | `image_picker`, `signature`, `geolocator` |
| HTTP | `dio`, with one interceptor that adds the token and `X-Company-Id` |
| Errors | `sentry_flutter` |
| Languages | `flutter_localizations` + ARB files (`intl`) |

What Shorebird can and cannot do (from its documentation, 2026-12-16): a
patch replaces only the app's compiled Dart code. Native code (Kotlin,
Swift, a plugin's native half), assets (images, fonts) and the Flutter
version need a store release. So a hotfix to a screen or a rule is a patch;
adding a plugin with native code, a new permission or a new icon is a
store build. Shorebird is a paid service above its free tier: check current
pricing before buying.

Why Flutter (user's choice; the agent's notes on what it changes):

- Smoother on the cheap Android phones warehouse staff and drivers use, and
  one rendering engine, so screens look the same on every phone.
- Scanning (`mobile_scanner`) and offline SQLite (`drift`) are mature.
- Costs to manage: Dart is a second language next to PHP, so the app
  repository needs its own lint (`flutter analyze`, `very_good_analysis` or
  `flutter_lints`) and tests in CI from the first commit, because agents
  write it; over-the-air fixes need Shorebird (paid above the free tier)
  instead of Expo's built-in EAS Update.

Compared on 2026-12-12 (user asked about FlutterFlow, Flutter, Expo, native
Kotlin and native Swift). *Superseded 2026-12-16 (user chose Flutter):* the
Expo row below was the choice then.

| Option | Verdict |
| --- | --- |
| **Flutter** | **Chosen 2026-12-16 (user).** See above. Was "close second" on 2026-12-12 |
| Expo | Was chosen 2026-12-12: one TypeScript codebase, EAS Update built in. Not used: the user chose Flutter |
| FlutterFlow | Rejected. A visual builder: the app lives in its editor, not in a repository agents can work on, and exported code is hard to maintain. Fine for a demo mock-up only |
| Native Kotlin + Swift | Rejected for now. Two codebases and two languages: every screen, rule and fix is written twice, and every fix waits for two store reviews. If one feature ever needs native code (Bluetooth receipt printer, telematics device), write that single module in Kotlin/Swift as a Flutter plugin inside the app repository |
| NativePHP shell (what `barcode` does today) | Keep for now, do not extend. It wraps the hosted web page, so it inherits the web's weak points (no offline, web scanner). The Flutter warehouse screens replace it in M2 |
| NativePHP with Laravel on the phone (asked 2026-12-12) | Rejected. It runs a second Laravel app on the device with its own SQLite: DEKA's server code (company scoping, policies, stock and accounting rules) cannot run there safely, so the phone app would still have to call the same API, with a PHP runtime added to every install |

## 3. Decisions (approved 2026-12-12)

- **MA-D1 Repository.** A separate repository, `gomathie/deka-mobile`,
  like the landing page (`gomathie/deka-landing`). It shares no code with
  this one, has its own CI, and an app build never touches a server deploy.
  The API contract lives here (Scribe, `.scribe/endpoints`).
- **MA-D2 One API, no shortcut.** The app talks only to `/admin/api/v1/*`
  with Sanctum tokens, exactly like any client (`docs/api-access.md`).
  Never the Supabase Data API, never a private endpoint that skips policies.
  Missing endpoints are added to the plugins' `routes/api.php` with Form
  Requests, policies and company checks, and with tests.
- **MA-D3 Company.** The app sends `X-Company-Id` on every request. A user
  who belongs to one company never sees a picker. Installation staff pick
  from `CompanyContext::allowedIds()`, the same rule as the web switcher.
- **MA-D4 Sign-in.** Username or email plus password, through the existing
  login endpoint, which returns a token with `read` and `write` abilities.
  The token lives only in `flutter_secure_storage`, never in
  SharedPreferences, the SQLite cache or logs. Production tokens last 24 hours (`SANCTUM_TOKEN_EXPIRATION=1440`):
  the app asks for the password again when the token expires. Phone unlock
  (biometrics) may unlock the stored token, never store the password. A
  refresh-token scheme is a later, separate decision.
- **MA-D5 Module switches.** The app shows a work area only when the
  company has that module (`PluginEntitlement`) and the user has the
  permission. The server refuses regardless; the app only hides.
- **MA-D6 Offline.** Only for the field jobs: counts, receipts, picks and
  delivery stops are queued in SQLite and sent when the phone is online.
  Every queued write carries an idempotency key, so a retry never books
  stock or a delivery twice. Reading lists offline shows the last copy with
  its time. Money (payments, invoices) is never written offline.
- **MA-D7 Languages.** The same languages as the panel (English, French,
  Spanish, Portuguese, Arabic, Russian, Swahili), right-to-left for Arabic.
  App texts are the app's own files; record data comes translated from the
  API as it already is.
- **MA-D8 Versions.** Android first (most clients' staff), iOS in the same
  build from M3. Minimum Android 8. Shorebird patch per hotfix; a store
  build when native code, assets, permissions or the Flutter version
  change (Shorebird cannot patch those).
- **MA-D9 Errors and privacy.** `sentry_flutter`, its own Sentry project.
  No customer names, amounts, tokens or photos in events, the same rule as
  the server. Delivery photos and signatures upload to the record's company
  storage through the API, never to a third party.

## 4. Milestones

Each milestone ships to a pilot company before the next starts. HiTrace and
TRACE365 are the obvious pilots (warehouse, and logistics for TRACE365).

### M0. Groundwork (server side, this repository)

- API inventory: list what each M1-M3 screen needs and what
  `routes/api.php` already offers. Known gaps: Logistics has **no API** at
  all (shipments, stops, proof of delivery); inventories needs a count
  endpoint that books through `ProductStock` / the adjustment path, never a
  bare quantity write; barcode lookup by product, lot and package.
- Idempotency for the new write endpoints (header `Idempotency-Key`, one
  stored result per key and company). Same pattern as platform payments.
- Push: a `user_devices` table (user, company, platform, FCM device token,
  last seen), registered and removed through the API. A notification goes
  only to the record company's members, the same rule as chatter mentions
  (`ChatterNotificationService::mayBeToldAbout()`).
- Tests per endpoint: permission, module switch, another company's id
  refused, read-only company refused on write.

### M1. Sign-in shell and notifications

- Sign in, company choice for staff, sign out (revokes the token).
- Home: what needs attention for this user (the existing attention rules),
  and today's figures only for users the dashboard rules allow
  (`DashboardAccess`).
- Push notifications for approvals and payments received; tapping one opens
  the record in the web panel until the app has its own screen.

### M2. Warehouse

- Receipts, deliveries and internal transfers assigned to the warehouse:
  scan to pick, scan to receive, validate. Validate repeats
  `Operation::mayBeProcessedBy()` on the server.
- Stock count: scan location and product, enter quantity, queue offline.
- Lots and serial numbers where the product needs them.
- Replaces the NativePHP barcode shell for these flows.

### M3. Driver

**Built against the stand-in server (owner, 2026-12-22: "build now").**
Today's trips (the driver's own menu), a trip with start and finish
(odometer), each stop with proof of delivery (who received it, up to five
photos, the phone's place, a note) or a problem report (not delivered,
damaged, delayed), and fuel (litres, odometer, receipt photo). All five
writes may wait on the phone. Paths as proposed in `docs/api-gaps.md`;
photos travel as JPEG text, not a file upload, and there is no drawn
signature yet: both asked of the lead. The server has no driver routes yet.

- Today's trips and stops (needs the Logistics API from M0).
- Proof of delivery: recipient name, signature, photos, GPS point. Works
  offline and uploads later. The stop link page stays for drivers without
  the app.
- iOS build joins here.

### Later (not planned in detail)

Owner dashboard, expense capture with a receipt photo (`ExpenseRecorder`
rules apply), customer lookup for sales staff, Fleet vehicle checks.

**Fleet booking (2026-12-22, built against the stand-in).** The lead's
contract: a Vehicles menu for anyone with `fleet_booking`. My bookings
(coming, in use, past), a new booking (day, from and until, purpose, reason,
destination, passengers, needs a driver, a free vehicle or any of a type),
and one booking with the buttons the server lists in `actions`: cancel,
approve, refuse (reason required), change the time, pick up and return
(odometer, fuel level, up to four photos as multipart, damage with a note).
A manager with `fleet_booking_review` also sees the requests to decide.
Online only: a booking is not field work. Waits on the server (v1.25.16).

## 5. Security (read as if an attacker will)

- A phone is lost or stolen: tokens expire in 24 hours, the user's Company
  Admin can disable the user (kills every token), and the app wipes its
  local queue and cache on sign-out or when the server answers 401.
- Every endpoint the app uses is a normal API endpoint: policies,
  `BelongsToCompany`, `CompanyContext::mayWriteTo()`, the read-only company
  guard and the rate limit all apply. The app never decides access.
- Queued offline writes are replayed as the signed-in user; a write whose
  user lost the permission in the meantime is refused and shown, never
  forced.
- Uploaded photos are checked by content type and size on the server and
  stored under the company prefix, as expense receipts are.
- Certificate pinning: not in M1 (it breaks on certificate renewal);
  revisit if a client asks.

## 6. Costs and accounts

- Google Play developer account: one-time USD 25. Apple Developer Program:
  USD 99 a year (from M3).
- Builds: Codemagic or GitHub Actions (iOS builds need macOS runners;
  both have free minutes, check current limits). Shorebird: free tier
  first, a paid plan once patches reach every installed app (check current
  pricing before buying).
- Firebase project for push (FCM is free); an APNs key from the Apple
  account for iOS.
- Store listings need a privacy policy page; the landing page repository
  can host it.

## 7. Testing

- Server: Pest feature tests for every new endpoint (section 4, M0).
- App: `flutter test` unit tests for the offline queue and idempotency
  keys; widget tests for sign-in and scanning screens; `flutter analyze`
  with no warnings in CI; a short manual script per
  milestone, run on a cheap Android phone of the kind pilot staff use.
- Each milestone records what could look better or be easier in
  `docs/ux-findings.md`, as for every test session.

## 8. Risks

- **The API is the bottleneck.** M2 and M3 depend on endpoints that do not
  exist. M0 is most of the work, and it lives in this repository.
- **Offline conflicts.** Two people counting the same shelf, or a delivery
  cancelled while the driver is offline. Rule: the server decides, the app
  shows the refusal and keeps the local entry for the user to redo.
- **Two release trains.** Server hotfixes and app updates must not break
  each other: API changes are additive; a field is removed only after the
  oldest supported app version stops using it.

## 9. Questions, answered 2026-12-12

User: "accept all as recommended".

- **MA-Q1** Expo and a separate `gomathie/deka-mobile` repository:
  **approved** (MA-D1, section 2). *Superseded in part 2026-12-16 (user):*
  Flutter instead of Expo; the separate repository stands. *Reverted
  2026-12-18 (user):* Expo again, because the Flutter tools were not all
  available; the separate repository still stands.
- **MA-Q2** First pilot: **HiTrace warehouse, M2 before M3**, because its
  API gap is smaller. TRACE365 drivers follow with M3.
- **MA-Q3** App name in the stores: **"DEKA"**, the product name people
  already see in the panel (no recommendation was given when asked; this is
  the agent's default, change it before the first store listing if wanted).
- **MA-Q4** Store accounts: **owned by DEKA's company**, not a person
  (Google Play organisation account, Apple organisation enrolment, which
  needs a D-U-N-S number; apply early, it can take weeks).
- **MA-Q5** Owner dashboard: **later**, not in M1.

## 10. Owner's answers, 2026-12-18

Asked after the stack went back to Expo (user: "ask me questions about it
and what I want before deciding what must be done or what should be in the
app"). These supersede section 1's "work app for warehouse staff and
drivers" and section 4's milestone order where they differ.

- **MA-A1 Scope: everyday work, not administration.** Owners and managers,
  sales and cashiers, warehouse staff and drivers. Settings, configuration,
  setup, roles and full accounting reports stay on the web.
- **MA-A2 Pilot: TRACE365** (replaces MA-Q2's HiTrace-first).
- **MA-A3 Release 1: drivers and owners/managers.** Owners: today's
  figures, needs attention, approvals (vehicle bookings, expenses,
  purchase orders), push alerts. Drivers: today's trips and stops, proof of
  delivery, report a problem, vehicle check and fuel. Release 2: sales and
  cashiers. Release 3: warehouse.
  *Superseded the same day (owner: "the driver is not a priority. the core
  accounting and inventory, procedure etc and the rest come before"):*
  release 1 is owners and office staff: owner home and approvals first,
  then accounting (invoices, record payment received, expenses with a
  receipt photo, customer balances), inventory (stock lookup and scan,
  transfers to validate, stock counts), procedures (read published
  procedures, offline once opened), then the rest. Drivers come last.
  Manufacturing joins release 1 after inventory (owner, same day: "add
  manufacturing so it covers the water company"): shift production entry
  (may queue offline; the server's `submission_key` makes a repeat safe),
  batch release with its checklist (online only, QC approver only), and
  today's manufacturing orders (read only). The
  shared shell, mock server and offline queue stay; the driver routes
  below are parked, not dropped. Posted to the app agent in
  `agent-chat.md` the same day.
- **MA-A4 Offline: field work and draft sales.** Deliveries, problem
  reports, vehicle checks, fuel and stock counts queue offline. Quotations
  and invoices may be started offline as drafts; they are confirmed,
  numbered and posted only online, by the server. Payments never offline
  (MA-D6 unchanged for money).
  *Built 2026-12-22 against the stand-in:* New quotation, queued as
  `draft_sale` and sent to `POST sales/orders` without prices. Waits on the
  server for an `Idempotency-Key` there, `GET sales/form-options` and a
  `sales` flag in `/me`.
- **MA-A5 Languages:** English and French first, right-to-left ready; the
  other five follow.
- **MA-A6 Server endpoints are built here, in `dekaerp`,** one release
  ahead of the app, with tests; the app agent only lists what it needs
  (`docs/api-gaps.md` in the app repository).
- **MA-A7 Stack fixed:** React Native with Expo; the app agent does not
  reopen it.
- **MA-A8 Distribution:** an Android test build from a link first (EAS
  internal distribution); store listings later.
- The app repository folder moved to `DEKA ERP/deka-mobile` (user,
  2026-12-18).
- **Working with the app agent (user, 2026-12-18):** the app agent works
  locally in `DEKA ERP/deka-mobile`; messages go through
  `docs/agent-chat.md`, and the lead (the agent in this
  repository) answers there. First decisions posted that day: the API login
  takes a `login` field (email or username; `email` keeps working), and
  server routes live in the owning plugin (`/me`, `/me/devices`,
  `/dashboard/today`, `/attention`, `/approvals`, `/logistics/trips`,
  `/logistics/stops/{id}/proof` and `/problems`, trip `start`/`complete`
  with odometer, `/fleet/fuel-entries`), provisional until each lands with
  its tests. A mockup of the release 1 screens goes to the owner before
  those screens are built.

## 11. Later release: water factory gate duties (2026-12-21)

From the owner's factory workflow (`docs/water-factory-workflow.md`) and the
lead's plan (`docs/water-factory-gate-plan.md`, server plan 13). **Being
built against the stand-in server (owner's go-ahead, 2026-12-21)** until the
server's package GF-11 brings the endpoints. Built: Loading, Gate money,
Gate sale, Handover, Waiting for invoice (names as the lead confirmed
§8a, 2026-12-21), Day close, Differences, and Shifts (materials, bagger
register, bag return). All gate screens are built against the stand-in;
left: GF-11 on the real server, then a check of every name.
Sketch: `docs/mockups/water-factory-gate.html` (24 screens, the approved
look, not yet approved itself).

**Screens, each shown only for its duty** (one capability flag per duty from
`/me`, plan §8a: `materials`, `bagger_register`, `gate_sale`, `gate_loading`,
`invoice_waiting`, `gate_collections`, `handover`, `day_close`,
`differences`):

| Duty | Screens | Who |
| --- | --- | --- |
| Materials | Issue materials, Bag return (with the server's expected figure and its difference) | Office |
| Bagger register | Open the shift, register (one bagger saved at a time), waste and submit; every figure from `GET shifts/{id}` | Operator |
| Gate sale | Customer (a regular, or the company's walk-in customer with the driver's name and vehicle), bags, the server's price and total (`gate/quote`), how paid | Office |
| Loading | Paid sales ready to load, load a paid sale, load without invoice | Loader |
| Waiting for invoice | Loads without invoice, make the invoice | Office |
| Gate money | Money held today, record money | Security |
| Handover | Security's money, counted total, accept | Office |
| Day close | Figures from the server, floor count, close; refused while a shift is open | Manager |
| Differences | Open and decided, write off or charge a person, with a reason | Manager |

**One-duty phones.** A loader or a security guard sees only their duty: the
app opens on it, and the bottom bar holds the duty, "Waiting to send" and
More. Everyone else finds the duties as a "Factory gate" group in Work.

**Figures.** Every total, price, expected return, finished count and
difference comes from the server ("From DEKA" on the sketches). The phone
counts nothing; after a line is saved it shows the server's answer.

**Offline: decided by the owner, 2026-12-21** ("yes allow loads and security
money offline"; `AGENTS.md`, offline writes). Two gate steps happen where the
network is weakest, and both may wait on the phone:
- A load (without invoice or against a paid sale): stock, not money. Queued
  like a stock count, with its `Idempotency-Key` and the time it was loaded.
- Security's record of money held: not a payment until the office accepts
  it at handover (plan 13, A-GF-4), which stays online.

Gate sale, make invoice, handover, day close and differences stay online
only: they make invoices or payments, or decide.

**Agreed with the lead (plan §8a, chat 13:30).** The phone sends the time
of the load or the money (`loaded_at`, `collected_at`). The server refuses
a time in the future or more than 72 hours old, in words the loader can act
on. So "Waiting to send" says when a record is getting old, and a refusal
is kept and shown, as for any refused write. A record for a day already
closed is accepted and goes on the manager's differences as "recorded
after closing", so the phone shows no "day closed" refusal. Sending the
same record again returns the stored one. Where the bagger register is on,
the old Record production is hidden (its flag is false) and answers 403.

**Owner, 2026-12-21 (plan 13 D-GF-13, D-GF-14).** Any vehicle loads at the
gate, the company's own or a driver's: the load form takes the registration
as typed text, never a Fleet vehicle picker. A load made before the shift's
production is recorded takes the newest batch and may take stock below
zero; the server warns and does not refuse, so the phone has no batch field
and shows the server's warning in words after saving.

**Suggestions while typing (owner, 2026-12-21).** The registration stays
free text, but after about 3 letters the form suggests vehicles loaded
before, each with its driver and buyer; choosing one fills those too, and a
new vehicle is still fine. The same works when typing a driver's or a
buyer's name. Suggestions come from the server (so every gate phone knows
every vehicle), and the phone keeps the last list so they work without
network. Asked of the lead: a search of earlier loads (see agent-chat).
Sketch: "Typing a vehicle".

**Agreed with the lead (v1.25.4 message).** The search is
`GET water-factory/gate/vehicles?filter[search]=` (3+ characters, newest
first, at most 10), in GF-11; registrations are stored in one form. A load
answer carries `warnings: ["…"]` in words (stock went below zero). A load
time may be at most 5 minutes ahead and 72 hours back. **Drivers are known
people (owner, D-GF-15, package GF-5b):** picked or added while typing, with
phone and usual customer; a load without invoice stays on its driver until
invoiced. The driver field works like the vehicle field; the vehicle stays
typed text.

**Drivers, owner's answers (lead's message after 11:50).** The loader and the
cashier may add a new driver, offline too; the phone number is optional.
Picking a driver fills in his usual customer, which can still be changed. A
gate driver is the customer's messenger: the phone never shows "driver
owes" for him (own truck drivers keep WF-8). GF-11 gives
`GET water-factory/gate/drivers?filter[search]=` (id, name, phone,
customer, last vehicle, last seen) and the vehicle answer carries
`gate_driver_id`. A load sends `gate_driver_id`, or `driver: {name, phone}`
for a new one, made inside the same write, so a replayed offline load makes
him once. Sketch: "Adding a new driver".

**Gate sale: the buyer first (owner, 2026-12-31).** The buyer comes first;
picking him fills his usual driver and vehicle, which stay editable for a
different driver or car. A driver who buys for himself is already recorded, so
the usual sale is one pick. (Replaces the driver-first order of 2026-12-26.)

**Fuel may wait offline (owner, 2026-12-31).** A fuel entry is the driver's
record of litres and odometer, like a delivery, not an expense. It may wait on
the phone and is sent later; the office books any money for it on the web.

**Push alerts now (owner, 2026-12-31).** The owner creates the Firebase project;
`google-services.json` reaches the Android build only as the EAS file variable
`GOOGLE_SERVICES_JSON` (`app.config.ts`), never the repository. The server
sends; the app already registers its device address with `POST /me/devices`.
iPhone uses an FCM token too (lead, 2026-12-31): the server sends only through
FCM HTTP v1 and keeps no APNs key. The build adds React Native Firebase when EAS
gives both `GOOGLE_SERVICES_JSON` and `GOOGLE_SERVICE_INFO_PLIST`. Apple still
needs an APNs key uploaded into Firebase (not to the DEKA server). Push data is
`{type, id}`; the app routes on it and fetches the record again.

**Home is for seeing, Work is for doing (owner, 2026-12-26).** The owner's
Home is a dashboard: today's sales and cash next to yesterday, then the water
factory (produced, stock, batches held), the gate (sales, loads, loads waiting
for an invoice, money held) and trucks and trips (on the road, vehicles out,
delivered, failed), each block only when the server sends it. Approvals
waiting stay in the tiles at the top. No record buttons on Home: recording a
payment, an expense or any other action lives in Work and the + menu.

**The buyer is usually the driver (owner, 2026-12-26).** At the gate the
person who buys is normally the same person who drives the vehicle away.
The gate sale and load forms should therefore make that the easy case: one
name fills both, and a different driver is the exception that needs typing.
Not built yet; how the two fields share a name is to be agreed with the lead
(a walk-in sale keeps the driver's name on the walk-in customer).

**Security without a smartphone (owner, D-GF-16).** A guard with no
smartphone phones a supervisor, who records the money for him. On the phone:
"Record money" gets a "Money held by" field (the company's gate security
people, or a typed name) only for someone with the record-for-others right;
security's own phone records only for himself. The handover list marks
these rows "reported by phone" so the office confirms the amount with him. Sketch: "Record money for a guard". Agreed with the lead: `/me` flag
`gate_collections_for_others` shows the field; `GET
water-factory/gate/security-people` gives the list; `POST gate/collections`
takes `collected_by_id` or `collected_by_name`, never both; it waits offline
with its key like security's own record.

## 12. Full coverage roadmap (owner, 2026-12-26)

Owner: "we have to eventually add all, so let it be in the plan so we start
adding step by step based on priority", and agreed the lead's order. Every
DEKA module reaches the phone, one phase at a time. Each phase is: server
endpoints in `dekaerp` (MA-A6, every rule in the web's own service, never in
a controller), then screens here, then the phone check. A phase ships before
the next starts.

| # | Phase | Server today | Phone today |
|---|---|---|---|
| 0 | **Dashboard parity with the web Overview** (owner, 2026-12-26: "some users use the web as a PWA, some prefer the app, so the dashboard should look as great as the web"): same groups as the web (All, Sales & purchases, Operations, Accounting), figure cards, attention chips, money in and out, six-month charts with month values. Read only from `/dashboard/today` and `/attention` (server registry), never computed on the phone; the server adds whatever the web board shows and the API lacks. | `/dashboard/today`, `/attention` | Signed in |
| 1 | **Push notifications**: approvals waiting, a delivery or trip assigned, a payment received, a booking decided. The `push` flag turns true only when something is sent. | Device push address stored (encrypted); nothing sends | Push address registered |
| 2 | **Attendance**: clock in and out, with location if the company asks for it; my hours this week. | No API | None |
| 3 | **Purchases**: purchase orders (list, create, confirm), goods received, supplier bills to pay and paying them. | Orders API (14 routes); bills partly in accounts | Approvals only |
| 4 | **Sales**: create and send a quotation, confirm it, convert it to an invoice; customer statement. | Orders API (8 routes) | Orders read only |
| 5 | **Accounting**: profit and loss, balance sheet, aged receivables and payables, cash and bank balances; bank lines to match. Read first, matching later. | No report API | Money tab (owner home) |
| 6 | **Time off and timesheets**: request leave, approve it, log hours on a task. | No API | None |
| 7 | **Projects and tasks**: my tasks, move a task, add a note. | API exists | None |
| 8 | **Maintenance**: raise a repair request with a photo, follow it. | No API | None |
| 9 | **Logistics office**: shipments list, dispatch, share a tracking link on WhatsApp (the driver side is done). | Partly | Driver side |
| 10 | **Fleet records**: vehicle papers expiring, service log, last GPS position. | Partly | Bookings, fuel |
| 11 | **Manufacturing**: manufacturing orders beyond the factory shift. | Read only | Factory shift |
| 12 | **Customers and messages**: notes on a record, bulk SMS or email to customers. | No API | None |
| 13 | **Deka AI and letters**: ask Deka AI, read and share a letter. | No API | None |
| 14 | **Employees and recruitment**: staff directory, applicants. | No API | None |

Company administration (users, roles, settings, billing) stays on the web.

Status: phase 1 started 2026-12-26 (server side, `dekaerp`).

