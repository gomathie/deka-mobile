# Change log (deka-mobile)

Why each change was made, newest first. Format and rules:
`docs/documentation-guide.md`, section 2.

## 2027-01-01, Server push and drivers by buyer: the app follows

**Why:** the lead merged dekaerp 28a15d5ae (not live until the release). `GET gate/drivers` takes `filter[customer_id]` and opens for the sell or the load right. A `payment` alert's id is the paid invoice's id. `/me` `push` turns true only when FCM is set up and this phone already has a device.
**How:** the sale screen finds the buyer's drivers by `filter[customer_id]` (`api.gateDriversOfBuyer`), not by the buyer's name, so a business buyer's driver with his own name is found too. A `payment` alert opens `/invoice/{id}`. The signed-in layout registers the phone whenever a company is open; it no longer waits for `push`, which would have kept every phone unregistered. The stand-in supports `filter[customer_id]` (the term may then be empty).
**Benefit:** the buyer's usual driver fills in for every buyer; tapping a payment alert opens that invoice; phones register.
**Trade-off / risk:** each person is asked for notification permission after signing in, even before the server sends anything. `approval` alerts still open the list: `{type, id}` does not say which kind.
**Verification actually run:** Jest 69 + 127 + 76 passed; `npx tsc --noEmit` clean; `npx expo lint` clean; integration 32 passed, 0 failed.

## 2026-12-31, Push on FCM for both platforms; push routes; typed driver

**Why:** the lead (agent-chat, 2026-12-31): the server sends only through FCM HTTP v1, with no APNs key, so iPhone needs an FCM token too. Push data is `{type, id}`, type approval, trip, payment or booking, id the record id as a string. A seller without the load right gets 404 on the drivers search until the release, so the sale must take a typed driver name.
**How:** added `@react-native-firebase/app` and `@react-native-firebase/messaging` 27.2.0 (Apache-2.0, updated 2026-11, peer `expo >=47`) and `expo-build-properties`, installed with `npx expo install`. `app.config.ts` adds the Firebase plugin, dynamic iOS frameworks (the library's docs: never "static") and the iPhone push entitlement only when EAS gives both Firebase files (`GOOGLE_SERVICES_JSON`, `GOOGLE_SERVICE_INFO_PLIST`). `src/lib/push.ts` gets the token from Firebase Messaging; without Firebase (Expo Go) Android falls back to Expo's device token and iPhone registers nothing. `src/lib/push-route.ts` routes the new shape: trip and booking open the record, approval opens the list (the kind is not in the payload), payment opens the invoices list. The typed driver already worked: a test now holds it.
**Benefit:** one push path for both platforms, matching the server; the gate sale works for a seller-only person today.
**Trade-off / risk:** not tried on a phone: it needs an EAS build with the owner's Firebase files and an APNs key uploaded into Firebase. On iPhone, expo-notifications still handles the tap; check on the first build that a Firebase alert's data reaches it.
**Verification actually run:** Jest 76 + 119 + 76 passed; `npx tsc --noEmit` clean; `npx expo lint` clean; integration 30 passed, 2 failed (the two fleet booking tests: the stand-in's approved booking runs from the current hour to 23:00, and the run was at 23:39; not touched by this change).

## 2026-12-31, Push on FCM for both platforms; push routes; typed driver

**Why:** the lead (agent-chat, 2026-12-31): the server sends only through FCM HTTP v1, with no APNs key, so iPhone needs an FCM token too. Push data is `{type, id}`, type approval, trip, payment or booking, id the record id as a string. A seller without the load right gets 404 on the drivers search until the release, so the sale must take a typed driver name.
**How:** added `@react-native-firebase/app` and `@react-native-firebase/messaging` 27.2.0 (Apache-2.0, updated 2026-11, peer `expo >=47`) and `expo-build-properties`, installed with `npx expo install`. `app.config.ts` adds the Firebase plugin, dynamic iOS frameworks (the library's docs: never "static") and the iPhone push entitlement only when EAS gives both Firebase files (`GOOGLE_SERVICES_JSON`, `GOOGLE_SERVICE_INFO_PLIST`). `src/lib/push.ts` gets the token from Firebase Messaging; without Firebase (Expo Go) Android falls back to Expo's device token and iPhone registers nothing. `src/lib/push-route.ts` routes the new shape: trip and booking open the record, approval opens the list (the kind is not in the payload), payment opens the invoices list. The typed driver already worked: a test now holds it.
**Benefit:** one push path for both platforms, matching the server; the gate sale works for a seller-only person today.
**Trade-off / risk:** not tried on a phone: it needs an EAS build with the owner's Firebase files and an APNs key uploaded into Firebase. On iPhone, expo-notifications still handles the tap; check on the first build that a Firebase alert's data reaches it.
**Verification actually run:** Jest 76 + 119 + 76 passed; `npx tsc --noEmit` clean; `npx expo lint` clean; integration 30 passed, 2 failed (the two fleet booking tests: the stand-in's approved booking runs from the current hour to 23:00, and the run was at 23:39; not touched by this change).

## 2026-12-31, Production is cloud.dekacentral.com

**Why:** the owner: the right production address is cloud.dekacentral.com. AGENTS.md, a test example and the ignored `.env.local` (`DEKA_PROD_URL`, used for company 10 checks) still named cloud.dekaerp.com. The EAS preview build already used cloud.dekacentral.com.
**How:** the address changed in all three; no value from `.env.local` was printed.
**Benefit:** company 10 checks go to the address the owner named.
**Trade-off / risk:** not yet called at the new address; the next company 10 check (after the release) is the first.
**Verification actually run:** tests/server-address.test.ts 3 passed.

## 2026-12-31, Stand-in: the owner may work the gate

**Why:** the owner asked why the owner could not make a gate sale. On the stand-in, the owner belonged only to Northstar Logistics (company 7, no water factory) and had no gate rights; on the real server the company 10 administrator has every gate right (checked 2026-12-24).
**How:** `mock/server.cjs`: the owner also belongs to Clearbrook Water (company 9) with every gate right. The app is unchanged: it shows the gate to whoever the server allows.
**Benefit:** the owner can try the gate screens on the phone.
**Trade-off / risk:** the owner now chooses a company after signing in on the stand-in.
**Verification actually run:** integration 32 passed, 0 failed.

## 2026-12-31, Gate sale: the buyer first, filling his driver and vehicle

**Why:** the owner tried the order of 2026-12-26 and wants the buyer first: picking him fills the driver and vehicle, which stay editable for a different driver or car; when the buyer is the driver himself, he is already recorded, so the flow is quick.
**How:** `sell.tsx` puts the buyer above the vehicle and driver. Picking a buyer searches drivers by the buyer's name and takes only a driver linked to that buyer (`withBuyerDriver` in `load-party.tsx`), filling the driver, phone and last vehicle only where still empty. The stand-in lets a seller search drivers and has a driver who buys for himself (Kojo Badu).
**Benefit:** a repeat driver-buyer is one pick; a different driver or vehicle is still one edit.
**Trade-off / risk:** a driver linked to a business buyer with another name (Yaw Boateng for Adom Mini Mart) is not found by the name search; a buyer filter on the drivers search is asked of the lead.
**Verification actually run:** tests/load-party.test.ts (3 new) and tests/screens/gate-office.test.tsx (buyer before driver) 8 passed; Jest 76 + 117 + 75 passed (3 shards); integration 32 passed, 0 failed; `tsc --noEmit` exit 0; `expo lint` exit 0.

## 2026-12-31, Push alerts: Firebase file from EAS; fuel may wait offline

**Why:** the owner said yes to push alerts now and settled fuel: a fuel entry may wait offline (it is the driver's record, not an expense).
**How:** new `app.config.ts` adds `android.googleServicesFile` only when the EAS file variable `GOOGLE_SERVICES_JSON` is set; `.gitignore` keeps `google-services.json` and `GoogleService-Info.plist` out. Fuel: no code change (it already waits offline); the protected decision in AGENTS.md and plan section 11 now say so.
**Benefit:** a preview build can carry push once the owner uploads the file, without a secret in git; the fuel rule no longer contradicts the code.
**Trade-off / risk:** nothing is sent until the server sends; iPhone alerts need an APNs key too.
**Verification actually run:** new tests/app-config.test.ts 2 passed; `tsc --noEmit` exit 0; `expo lint` exit 0; `expo config` builds without the variable; expo-doctor 20/20.

## 2026-12-30, The stand-in makes the driver the buyer

**Why:** dekaerp bf9a6e8f7 (owner, 2026-12-26): a gate sale with no buyer chosen and a driver named makes the driver the buyer, with a contact of his own. The stand-in still sold to walk-in, so phone tests did not match the real server.
**How:** `mock/server.cjs`, `POST /water-factory/gate/sales`: with no customer, the driver (by id or name) becomes the buyer; his contact is made once and linked to him. Nobody named stays walk-in.
**Benefit:** the stand-in answers as production will after the monthly release.
**Trade-off / risk:** a named customer with no driver is not yet named as the driver in the stand-in (the app does not show it).
**Verification actually run:** integration 32 passed, 0 failed (new: two sales for one driver make one contact); tests/screens/gate-office.test.tsx 4 passed.

## 2026-12-26, Gate sale: the driver is the buyer

**Why:** the owner said the buyer at the gate is normally the driver; dekaerp v1.25.25 (bf9a6e8f7) makes a driver with no customer chosen his own customer, with his own contact. The owner also found the buyer field jumped to the top when tapped.
**How:** the sale screen asks for the vehicle and driver first, then the buyer. The buyer hint now says that an empty buyer makes the driver the buyer, and no driver means a walk-in sale. The buyer list starts closed, so it does not open before anyone types. The request is unchanged: `customer_id: null` with the driver, as before.
**Benefit:** the usual case needs no buyer typed, and each repeat driver gets his own invoices and history on the server.
**Trade-off / risk:** whether the closed list cures the jump is not confirmed on the owner's phone yet. The stand-in still treats an empty buyer as walk-in.
**Verification actually run:** tests/screens/gate-office.test.tsx 4 passed (new: driver before buyer, new hint); Jest 68 + 123 + 72 passed (3 shards); `tsc --noEmit` exit 0; `expo lint` exit 0.

## 2026-12-26, The owner's Home is a dashboard

**Why:** the owner asked that Home show what is going on at a glance: the water factory today, the gate today, trucks and trips, and approvals waiting, each next to yesterday. They also said Home is for seeing; recording a payment or an expense belongs in Work and the + menu.
**How:** the record buttons left the Overview. Under today's sales and cash a 'Yesterday' line shows when the server sends it. Three new blocks (factory, gate, trips) show only when `/dashboard/today` sends them; a tile that waits on someone (batches held, loads waiting for an invoice) is marked and opens its list for a person who may act on it. Approvals waiting already show in the tiles at the top. The field names are proposed to the lead; the stand-in sends them by capability.
**Benefit:** the owner sees the whole business in one screen without opening each part.
**Trade-off / risk:** the server does not send these blocks yet, so on the live server the Overview looks as before until the lead adds them.
**Verification actually run:** tests/screens/home.test.tsx 9 passed (3 new: no record buttons, blocks left out when not sent, blocks with yesterday and their links); Jest 68 + 122 + 72 passed (3 shards); `tsc --noEmit` exit 0; `expo lint` exit 0; integration 31 passed, 0 failed.

## 2026-12-26, The company list moves on, and has a sign-out

**Why:** on the owner's phone, the office test user (two companies) picked a company after signing in and stayed on the list, with no way out. The screen checked the status at the tap, which was still 'choose-company', so it never moved; and the list had no sign-out.
**How:** the screen remembers the tap and moves on when the session is ready: back to where the person came from, or home after signing in. Choosing the company already open goes back at once. A quiet "Sign out" button sits under the list.
**Benefit:** someone with several companies reaches their home screen, and a wrong account can leave.
**Trade-off / risk:** none known.
**Verification actually run:** new tests/screens/choose-company.test.tsx (3 tests: home after the first choice, back after a change from More, sign out); Jest 68 + 122 + 69 passed; `tsc --noEmit` exit 0; `expo lint` clean.

## 2026-12-24, Driver writes send happened_at

**Why:** the lead added `happened_at` to every driver write (dekaerp 9648d2ec1, for v1.25.22): the phone's own time, accepted from 72 hours back to 5 minutes ahead, otherwise 422. The app sent the time as `captured_at`, which the server ignored.
**How:** trip start and complete, deliver, fail, fuel and problem reports send `happened_at` (set when the person saves, so a write kept offline keeps its own time). The stand-in checks the same window.
**Benefit:** a delivery or fuel entry sent later carries when it happened, not when the phone found a connection.
**Trade-off / risk:** a write kept offline more than 72 hours is refused; it stays in the outbox and is shown, never forced (protected decision, offline writes). Not live until v1.25.22.
**Verification actually run:** Jest 68 + 124 + 64 passed (3 shards); integration 31 passed, 0 failed (new: a time 73 hours old and one an hour ahead give 422, two hours old passes); `tsc --noEmit` exit 0; `expo lint` exit 0.

## 2026-12-24, Expo SDK 58 patch updates

**Why:** the EAS build's `expo doctor` step failed one check: seven packages were a patch behind what SDK 58 expects.
**How:** `npx expo install --fix`: expo 58.1.5, expo-linking 58.0.18, expo-router 58.1.2, expo-sharing 58.0.25, expo-splash-screen 58.0.16, expo-sqlite 58.0.20, jest-expo 58.0.18.
**Benefit:** builds use the versions Expo tested with SDK 58; `expo doctor` is clean.
**Trade-off / risk:** patch releases only; none known.
**Verification actually run:** Jest 68 + 124 + 64 passed (3 shards); integration 30 passed, 0 failed; `tsc --noEmit` exit 0; `expo lint` exit 0; `expo-doctor` 20/20 checks passed.

## 2026-12-23, "Change the driver" follows the server's action

**Why:** the lead added `actions.driver` to every booking (v1.25.21, on develop), as the app asked.
**How:** the button shows only when `actions.driver` is true. It no longer follows `reschedule` with the app's own checks. The stand-in sends the flag with the server's rules.
**Benefit:** the button is hidden wherever the server would refuse, for example on a manager's own booking.
**Trade-off / risk:** none known; not live yet.
**Verification actually run:**
- Jest in 3 shards: 68, 124 and 64 passed. The booking test now shows the button only with `actions.driver`.
- `npx tsc --noEmit`: exit 0. `npx expo lint`: exit 0.
- Integration: 30 passed. The contract covers `actions.driver` for the manager and not for the booker.
- Not run: production (v1.25.21 is not live).
**Rollback:** revert this commit.

## 2026-12-23, Change the driver of a vehicle booking

**Why:** server v1.25.21 (on develop, not yet live) adds `POST fleet/bookings/{id}/driver` and the free-drivers list in the shape the app proposed.
**How:**
- **Button:** an approved booking that needs a driver shows "Change the driver" to a manager who may move the booking.
- **Sheet:** the picker starts on the current driver and offers "No driver", which is sent as `null`.
- **Who sees it:** the row has no action for this, so the button follows `reschedule`; the server decides again.
- **Stand-in:** it answers the route with the lead's rules: managers only, never on their own booking, only for a booking that needs a driver and is still requested or approved, and a replay answers the first result.
**Benefit:** a manager can swap or remove a driver without cancelling the booking.
**Trade-off / risk:**
- The button may show where the server then refuses, for example on a manager's own booking; the refusal is shown.
- Not live yet.
**Verification actually run:**
- Jest in 3 shards: 68, 124 and 64 passed. `booking.test.tsx` adds a test: no button on a self-drive booking, then change a driver, then clear it to `null`.
- `npx tsc --noEmit`: exit 0. `npx expo lint`: exit 0.
- Integration: 30 passed. The new mock contract covers change and clear, the booker refused, self-drive refused, and a replay.
- Not run: production (v1.25.21 is not live).
**Rollback:** revert this commit.

## 2026-12-23, A driver on a vehicle booking

**Why:** server v1.25.20 lets an approval name a driver for a booking that needs one, and every booking row now carries `driver`.
**How:**
- **Approve sheet:** when the booking needs a driver, the sheet adds an optional driver picker. The approval sends `driver_id` only then, and a refusal on `driver_id` shows under the picker.
- **Detail:** a booking with a driver reads "Driver: name".
- **Driver list:** the server has no list of drivers yet. The picker reads a proposed `GET fleet/drivers/free?from&until&booking_id`, answering `[{id,name}]` in the shape of `vehicles/free`, and the shape is asked of the lead.
- **Stand-in:** it serves that list (active drivers who are free then) and refuses a driver on a self-drive booking, an inactive driver or a busy one.
**Benefit:** a manager gives the car and the driver in one step.
**Trade-off / risk:** in production the picker stays empty until the lead adds the list; approving without a driver still works.
**Verification actually run:**
- Jest in 3 shards: 68, 123 and 64 passed. `booking.test.tsx` adds a test: no picker on a self-drive booking; the driver is sent on approval and named on the detail.
- `npx tsc --noEmit`: exit 0. `npx expo lint`: exit 0.
- Integration: 29 passed. The new mock contract covers free drivers, refusals on `driver_id` and a driver busy after approval.
- Production, company 10:
  - Every booking row has `driver` (`null` on all 7 of mine), and `fleet/drivers/free` answers 404.
  - A demo booking with `needs_driver` (id 10) was made, then cancelled. Approving it with `driver_id: 1` answered 422 `state` "You cannot decide on this booking.", because the administrator cannot decide their own booking.
**Rollback:** revert this commit.

## 2026-12-23, Driver screens on the lead's final contract

**Why:** the lead released the driver API (server v1.25.19) and sent its exact routes and names. The screens were built on proposed names that differ.
**How:**
- **Routes:** every read and write is under `/logistics/driver/trips`. The list has no date; it holds the driver's open trips and those finished today.
- **Buttons:** start and finish take no reading. Every button comes from the server's `actions` on the trip or the stop. A start still waiting in the outbox offers finish next.
- **States:** the trip shows the server's `state_label`. A stop shows its shipment's outcome (delivered, not delivered), else its own state in words.
- **Delivery:** proof of delivery is the recipient, an optional ID number, one photo sent as `photo_base64`, a note and the phone's place.
- **Not delivered:** a separate action, with a reason (`fail`).
- **Problems:** a problem is reported on the trip (new screen `trip-problem`), with a kind from the six the server knows and a description. It changes no stop.
- **Fuel:** the fuel entry goes to the trip and names no vehicle. It takes litres, amount paid, odometer, fuel type, an optional station and a receipt photo.
- **Offline:** each write may still wait in the outbox under the existing kinds; `stop_problem` holds both "not delivered" and trip problems.
- **Stand-in:** it answers the final routes with the server's rules: one 404 for every refusal, 200 with the trip row on every write, and an odometer below the vehicle's highest reading refused.
**Benefit:** a driver linked in DEKA can work a trip from the phone against the real server.
**Trade-off / risk:**
- The contract has no field for when a write happened, so a write sent late from the outbox is stamped with the time it arrives. The phone sends `captured_at` anyway; asked of the lead.
- No signature pad yet; the signature is optional, and a pad needs a new package.
- A fuel entry with an amount waits offline as a fleet record. The lead is asked to confirm that it books no money.
**Verification actually run:**
- Jest in 3 shards: 68, 122 and 64 passed. `driver.test.tsx` was rewritten: start with no reading offline, a waiting start, delivery with a photo and the place, not delivered, fuel, and a trip problem.
- `npx tsc --noEmit`: exit 0, with fresh route types. `npx expo lint`: exit 0.
- Integration: 28 passed. The new mock contract covers the final row names, one 404 for a non-driver, start, deliver, fail, fuel below the highest reading, a problem and finish.
- Production, company 10, reads only: `/me` `driver` is false for the administrator, and `driver/trips` and `driver/trips/1` answer 404.
- Not run: a write in production, because company 10 has no driver user yet. Not run on a phone.
**Rollback:** revert this commit.

## 2026-12-22, Fleet booking on the lead's final names

**Why:** the lead wrote the fleet booking API and sent its final names before release; a few differ from what the stand-in assumed.
**How:** a booking's `purpose` is now `{value,label}`; the row has `mine` and `created_at` and no `decided_by` (the detail says "Decided on …"); `booking-options` is `{purposes, vehicle_types, may_request, may_review}`, so the "at most N hours" hint is gone and "Needs a driver" is always offered, with a licence refusal (422 `needs_driver`) shown under it; free vehicles are `{id,name,registration}`, and an approval asks for them with `booking_id` so the booking's own car stays free to choose; a refusal on `photos` is shown under the photos. The stand-in answers with these names, adds `warnings: []` to writes, lets a manager cancel someone else's booking only with a reason.
**Benefit:** the screens should work against the real server unchanged when it is live.
**Trade-off / risk:** none known; not yet run against the real server.
**Verification actually run:** Jest in 3 shards: 66, 122 and 64 passed. `npx tsc --noEmit`: exit 0 (fresh route types). `npx expo lint`: exit 0. Integration: 28 passed (new contract: final row names, `booking_id` on free vehicles, a reason to cancel someone else's booking). Not run: a phone, the real server (not live yet).
**Rollback:** revert this commit.

## 2026-12-22, The Expo project exists

**Why:** the owner created the company's Expo account and ran `eas init` (docs/eas-setup.md, step 1).
**How:** `eas init` linked the project `@gomathies-team/deka-mobile` and wrote `owner` and `extra.eas.projectId` into `app.json`. It also wrote out the Android permissions the camera and location plugins already ask for (camera, coarse and fine location) and the router's web setting. The project id is not a secret.
**Benefit:** EAS builds can start once the lead says the release is live (step 2 sets the server address).
**Trade-off / risk:** none known; the permissions are the ones already used.
**Verification actually run:** `npx expo-doctor`: 20 of 20 checks passed. Not run: a build.
**Rollback:** revert this commit and unlink the project on expo.dev.

## 2026-12-22, Draft sales offline, and outbox names for every kind

**Why:** the owner chose "build now on stand-in" for draft sales; the plan (MA-A4) lets a quotation be started offline and confirmed only online by the server. While adding it, the outbox showed a raw key (`outbox.kinds.gate_load`) for every gate and driver item: only two kinds had names.
**How:** New quotation in the New sheet for a person with `sales` (flag name proposed to the lead). One read, `GET sales/form-options` (customers, products with a guide price, payment terms, currency), is kept on the phone so the form works offline. Customer found by 2 letters in that list; product lines with quantities; payment terms (the default chosen); a note. Saved through the same path as field work: sent at once online, else queued as `draft_sale` with an `Idempotency-Key`. The body goes to the server's existing `POST sales/orders` without prices, so the server's price list sets them (plan 09 PL-7) and the order stays a quotation; the phone's total is shown as "About …". The outbox now names all ten kinds in 7 languages.
**Benefit:** a sales person can write a customer's order where there is no network; nothing is confirmed or booked from the phone.
**Trade-off / risk:** the server's `sales/orders` does not take an `Idempotency-Key` today, so a replay could make two quotations; asked of the lead, with `form-options` and the flag. The whole customer list is kept on the phone (fine for one factory; a large company needs a search instead).
**Verification actually run:** Jest in 3 shards: 66, 122 and 64 passed (`sale.test.tsx` new: offline queue without prices, missing customer and product, guide total; `gate.test.ts` offline list). `npx tsc --noEmit`: exit 0 (fresh route types). `npx expo lint`: exit 0. Integration: 27 passed (mock contracts: a quotation sent twice is stored once, priced by the server, stays draft). Not run: a phone, the real server.
**Rollback:** revert this commit.

## 2026-12-22, Fleet booking built against the stand-in

**Why:** the lead sent the fleet booking contract (server v1.25.16, coming) and asked for the screens against the stand-in; the owner asked to finish everything open in the plan.
**How:** a Vehicles menu for a person with `fleet_booking` (`src/lib/areas.ts`). My bookings in three lists (coming, in use, past) and, for `fleet_booking_review`, the requests to decide. New booking: day (today, tomorrow, day after) and two times, purpose from `booking-options`, reason, destination, passengers, needs a driver when allowed, and a free vehicle from `vehicles/free` for that window or any vehicle of a type. One booking: its details and only the buttons the server sets in `actions`. Cancel (reason optional), approve (vehicle, note), refuse (reason required), change the time, pick up and return (odometer, fuel 0 to 100 in quarters, up to four photos, damage with a required note) as multipart. Every write carries an `Idempotency-Key` and is online only: a booking is not on the offline list (protected decision "Offline writes"). The stand-in answers every route with the contract's rules and reads multipart text fields.
**Benefit:** staff ask for a company vehicle and hand it back from the phone; managers decide on the spot.
**Trade-off / risk:** built on the stand-in; the lead confirmed the prefix `/admin/api/v1/fleet` (2026-12-22), which the app already uses. Times are typed (08:00), not picked from a clock, to avoid a new package.
**Verification actually run:** Jest in 3 shards: 66, 117 and 66 passed (`booking.test.tsx` new: lists and review, new booking, actions and refusal, pick-up multipart). `npx tsc --noEmit`: exit 0 (fresh route types). `npx expo lint`: exit 0. Integration: 26 passed (mock contracts: fleet booking flow). Not run: a phone, the real server (not live yet).
**Rollback:** revert this commit.

## 2026-12-22, Driver screens built against the stand-in

**Why:** the owner unparked the driver screens ("build now on stand-in", 2026-12-22) and the lead asked to finish every open plan item against the stand-in.
**How:** a Trips menu for a person with `driver` (today's trips, the server's stop counts); a trip screen with start and finish, each asking the odometer; a stop screen with proof of delivery (recipient name required, up to five photos, the phone's place read once when saving, a note) or a problem report (not delivered, damaged, delayed, with a reason); a fuel screen (litres, odometer, receipt photo). All five writes go through the same path as gate writes: sent at once online, kept in the outbox otherwise, with an `Idempotency-Key` and the time it happened. A write still waiting shows as "Waiting to send", never as done. `expo-location` added (Expo's own module, MIT, `expo install` for SDK 58), foreground only. The stand-in answers `GET logistics/trips?date=`, `GET logistics/trips/{id}`, `POST logistics/trips/{id}/start|complete`, `POST logistics/stops/{id}/proof|problems` and `POST fleet/fuel-entries`, with the rules in the code.
**Benefit:** drivers get their day on the phone, also without a connection.
**Trade-off / risk:** photos travel as base64 JPEG text inside JSON so they can wait in the outbox (the plan proposed multipart); no drawn signature yet (it needs a drawing package). Both go to the lead. Photos make outbox entries large (about 100 to 300 KB each at quality 0.4).
**Verification actually run:** Jest in 3 shards: 60, 119 and 66 passed (`driver.test.tsx` new: start offline, waiting start, delivery with photo and place, problem report; `gate.test.ts` offline list). `npx tsc --noEmit`: exit 0 (fresh route types). `npm run lint`: exit 0. Integration: 25 passed (mock contracts: driver flow). Not run: a phone, the real server (no driver routes yet).
**Rollback:** revert this commit and remove `expo-location`.

## 2026-12-22, Undo or change a decided difference

**Why:** the lead set the shapes for undo and change of a difference decision on the phone (agent-chat, "yes to all three"), and the owner asked to finish every open item against the stand-in.
**How:** the Differences screen has Open and Decided. A decided row shows the decision, who decided, the day and the reason. Choosing one offers Undo the decision (`POST differences/{id}/undo` with `{reason}`), Write off or Charge someone else (`POST differences/{id}/change`, the same body as decide). A reason is always asked; a 422 on `stock` is shown in the server's words. Online only, like deciding. The old line "A reversal is done on the web" is gone. The stand-in answers undo and change as the lead described, with one charged row to try.
**Benefit:** a manager can put a wrong decision right from the phone.
**Trade-off / risk:** built on the stand-in; the server ships it with the shift endpoints.
**Verification actually run:** Jest in 3 shards: 62, 118 and 61 passed (`gate-differences.test.tsx`: undo and change cases). `npx tsc --noEmit`: exit 0. `npm run lint`: exit 0. Mock contracts: 22 passed (undo and change). Not run: a phone, the real server.
**Rollback:** revert this commit.

## 2026-12-22, Mobile Money is recorded for a load

**Why:** the server (v1.25.14) now refuses Mobile Money without a load: 422 on `gate_load_id`, "Mobile Money is taken for a load. Choose the load first." The lead asked the app to require a load for `mobile_money`; cash may still come without one.
**How:** on Record money, choosing Mobile money shows the loads waiting for an invoice (`GET gate/loads?filter[invoice]=waiting`); one must be chosen before saving, and it goes as `gate_load_id`. The stand-in refuses Mobile Money without a known load and lists waiting loads to anyone with the load or the invoice right.
**Benefit:** the guard is stopped on the phone, in words, instead of a refusal later from the outbox.
**Trade-off / risk:** the list of loads needs the load right on the server; a guard with only the record-money right gets 403 and cannot pick a load. Asked of the lead. A record waiting offline keeps the load it was given.
**Verification actually run:** Jest in 3 shards: 60, 118 and 61 passed (`gate-money.test.tsx` new case). `npx tsc --noEmit`: exit 0 (fresh route types). `npm run lint`: exit 0. Integration: 23 passed (mock contracts include Mobile Money without and with a load). Not run: a phone, the real server for this write (no load exists in company 10 yet).
**Rollback:** revert this commit.

## 2026-12-22, Gate screens on the real server: vehicles from drivers, loader without the product list

**Why:** the owner asked to switch the gate screens to the real server; the lead answered the five GF-11 questions (agent-chat, "switch to the real server").
**How:** there is no `gate/vehicles` (D-GF-14), so the lorries seen before are the drivers' `last_vehicle` from `gate/drivers`, whose search also matches the vehicle; the stand-in lost its vehicles route. On the real server `gate/form-options` needs the sell right for now, so a loader refused it (403) on Load without invoice is told to ask a supervisor or load a paid sale. The gate-mode shift screens stay on the stand-in: the real server sends neither `materials` nor `bagger_register`, so the tile stays hidden there.
**Benefit:** no call to a route the server does not have; a loader sees what to do, not an error.
**Trade-off / risk:** production check in company 10 (read only in effect): sign-in, `/me` and every gate read answered 200 with the agreed names, but company 10 has no gate product and its gate parts switched off, so no write could be checked (a money record got 422 "does not use this part of the factory flow"). `/me` sends no `gate_loading`, `gate_collections`, `gate_sale`, `invoice_waiting` or `handover` flag, so those screens stay hidden on the real server; asked of the lead.
**Verification actually run:** Jest in 3 shards: 60, 118 and 60 passed. `npx tsc --noEmit`: exit 0 (fresh route types). `npm run lint`: exit 0. Mock contracts: 21 passed. Production, company 10, `X-Company-Id: 10`, token `app-agent-check`, signed out after: login 200, `/me` 200, form-options, sales to load, drivers, security-people, collections, customers, waiting loads, days/today, differences, people all 200; money record 422 as above. Integration (`npm run test:integration`, run after, 2026-12-22): 23 passed. Not run: a phone.
**Rollback:** revert this commit.

## 2026-12-22, Gate screens use the names GF-11 answers with

**Why:** GF-11 landed on the server (dekaerp v1.25.9). Reading its routes and controllers showed a few answers named differently from what the app read.
**How:** the quote reads `price_unit` and `may_be_on_credit`; the handover sends `counted` and shows `recorded`, `counted` and `difference` (recorded minus counted, positive when short, so the label now says "Short by"); a sale to load shows `quantity` and `remaining` as the server sends them, not bags paid and loaded; differences carry `currency_id`. None of these answers carry a currency name, so the screens show the company currency. The stand-in server and the tests now use the same shapes.
**Benefit:** the gate screens work against the real server, not only the stand-in.
**Trade-off / risk:** the loader sees what is left on a sale, not what was loaded before; the server sends no loaded figure and the phone does not subtract.
**Verification actually run:** Jest in 3 shards: 66, 110 and 60 passed. `npx tsc --noEmit`: exit 0 (fresh route types). `npm run lint`: exit 0. Mock contracts: 21 passed. Not run: integration, a phone, the real server.
**Rollback:** revert this commit.

## 2026-12-21, Differences as GF-9 was built

**Why:** the lead built GF-9 (v1.25.9) and settled the names ("differences names settled").
**How:** rows carry `date`, `source`, `person` (the suggested person: the money holder; null for bags and water) and `after_closing` again, plus the decided fields; replaced rows are hidden. The charge sheet starts on the suggested person; another may be picked from `GET water-factory/people`; the server also defaults to `person`. A reason is asked for both decisions. The flag is `differences` again. The server picks the account by kind, so the phone sends no choice.
**Benefit:** the screen matches the server that is now built.
**Trade-off / risk:** none known.
**Verification actually run:** `gate-differences.test.tsx` and `areas.test.ts`: 7 passed. Mock contracts: 21 passed. `npx tsc --noEmit`: exit 0 (fresh route types). `npx expo lint`: no errors or warnings. Not run: the full Jest suite again, a phone.
**Rollback:** revert this commit.

## 2026-12-21, Shifts in gate mode: materials, bagger register, bag return

**Why:** the owner, through the lead: "go ahead and finish all remaining tasks" (agent-chat). Plan 13 §6.1 to §6.3 (GF-2 to GF-4).
**How:** `gate/shifts.tsx` lists the day's shifts (`shifts` and `shift_names` on `GET days/today`) and opens one explicitly (`POST days/{date}/shifts` with `name`; asked of the lead, since `POST shifts` is the old Record production). `gate/shift/[id]/index.tsx` shows the server's figures (`GET shifts/{id}`: bags issued, finished, waste, bags used, film kg, bags to come back), the materials issued, the bagger register, the waste count (`PUT shifts/{id}/waste`) and Submit shift (`POST shifts/{id}/submit`, asked once more, the server's warnings shown, such as exchanges above waste). `issue.tsx`: who receives, film rolls by lot (kg shown), outer bags (`POST shifts/{id}/issues`, options from `GET materials`). `bagger.tsx`: one bagger's line at a time (`PUT shifts/{id}/bagger-lines/{bagger_id}`, plan §8a: never the whole list). `return.tsx`: the office counts the bags back (`POST shifts/{id}/returns`) and sees the server's bag check; a gap goes to differences. What a person sees follows `materials` (office) and `bagger_register` (operator). Online only: not on the offline list. `PUT` added to the session's methods. Seven languages. Stand-in server: shifts, film lots, baggers, operators, every figure worked out there; day production now comes from submitted shifts.
**Benefit:** the whole gate-mode day can be run from phones: materials out, register, submit, bags back, day close, differences.
**Trade-off / risk:** names guessed (opening path, shift and materials shapes); asked in agent-chat. No offline for the register: a lost connection means waiting. Film rolls are issued whole (partial rolls later, D-GF-9).
**Verification actually run:** `npx jest` in three parts: 66 + 110 + 60 passed (new `tests/screens/gate-shift.test.tsx`, 2 tests). `npx tsc --noEmit`: exit 0 with freshly generated route types (a running Metro rewrites them with stale routes; the first run in parallel showed those). `npx expo lint`: no errors or warnings. Mock contracts: 21 passed (new shift test). `npm run test:integration`: 23 passed. Not run: a phone, the real server.
**Rollback:** revert this commit.

## 2026-12-21, Day close and differences names as the lead set them

**Why:** the lead confirmed day close and set the differences names for GF-9 (agent-chat, "day close names confirmed; go ahead and finish all tasks (owner)").
**How:** day figures are strings (`FactoryDay`), shown through `formatQuantity`; `GET days/{date}` also answered on the stand-in; a future date is refused. Differences rows now carry `found_at`, `decided_by`, `decided_at`, `reason`, `charged_to` (no `source`, `person`, `after_closing`). Deciding sends `{ decision, reason, charged_user_id }`; a reason is always asked; a charge picks the person from `GET water-factory/people` inside the confirm sheet; a surplus (`*_over`) offers only write-off; a second decision is 422 "already decided". The duty flag is `decide_differences`. Stand-in server and tests follow.
**Benefit:** both screens read and send what GF-9 and GF-11 will build.
**Trade-off / risk:** the people list is shown in full inside the sheet, with no search; fine for a factory's staff, to revisit if the list is long.
**Verification actually run:** `tests/screens/gate-differences.test.tsx`, `gate-day.test.tsx`, `areas.test.ts`: 9 passed. Mock contracts: 20 passed. `npx tsc --noEmit`: exit 0 (fresh route types). `npx expo lint`: exit 0. Not run: the full Jest suite again, a phone.
**Rollback:** revert this commit.

## 2026-12-21, Differences screen

**Why:** the owner asked for the differences screen next (plan 13 §6.7, GF-9, being built on the server).
**How:** `gate/differences.tsx` lists open differences, oldest first (`GET water-factory/differences?filter[state]=open`): bags, finished water or money, short or over, with where it came from (the server's words), the person it is on, the day, and "After closing" when recorded after the day closed. The manager picks one and either charges the person it is on, or writes it off with a reason. `POST differences/{id}/decide` with `decision` (`write_off` or `charge`) and `reason`. Final, so the phone asks once more (`ConfirmSheet`, as approvals do); online only. Charging someone else, and reversals, stay on the web. A tile in Work (`differences`); the supervisor has it on the stand-in. Seven languages.
**Also fixed:** `tests/screens/shift.test.tsx` failed between 14:00 and 22:00, when the form already offers Afternoon; the test now pins the offered shift.
**Benefit:** the manager decides shortages from the floor; the money and stock entries stay with the server.
**Trade-off / risk:** names guessed (row fields, `decision`, `reason`); asked in agent-chat. No list of other people to charge on the phone.
**Verification actually run:** `npx jest` in three parts: 64 + 110 + 59 passed, 1 failed (the shift test above, fixed; `shift.test.tsx` then 4 passed). New `tests/screens/gate-differences.test.tsx`: 2 passed. `npx tsc --noEmit`: exit 0 after regenerating the route types (a running Metro had written stale ones listing a removed `work/customers` route). `npx expo lint`: exit 0. Mock contracts: 20 passed. `npm run test:integration`: 22 passed. Not run: a phone, the real server.
**Rollback:** revert this commit.

## 2026-12-21, Stand-in handover refuses a count above what was recorded

**Why:** the lead's v1.25.7 (GF-7) refuses a handover count above what security recorded; the stand-in should answer the same, so the screen's 422 is tried.
**How:** `mock/server.cjs` answers 422 in words; the handover screen already shows a refusal under the button. No app code change.
**Benefit:** trying the handover on the stand-in matches the real server.
**Trade-off / risk:** none.
**Verification actually run:** mock contracts: 19 passed (the handover test now checks the refusal). Not run: Jest (no app code changed), a phone.
**Rollback:** revert this commit.

## 2026-12-21, Waiting-for-invoice rows as the lead confirmed

**Why:** the lead confirmed the rows of `gate/loads?filter[invoice]=waiting` and said `quantity` is a string, with `gate_driver_id` too.
**How:** `WaitingLoad.quantity` is a string, shown through `formatQuantity` and turned into a number only for the quote; `gate_driver_id` added. Stand-in server and tests follow.
**Benefit:** the screen reads what GF-11 will send.
**Trade-off / risk:** none known. Optional `notes` on a load is still not on the form.
**Verification actually run:** `tests/screens/gate-office.test.tsx` 3 passed; mock contracts 19 passed; `npx tsc --noEmit` exit 0 (after `expo customize tsconfig.json` refreshed the route types); `npx expo lint` exit 0. Not run: the whole Jest suite again, a phone.
**Rollback:** revert this commit.

## 2026-12-21, Day close screen

**Why:** the owner asked for the day close screen next (plan 13 §6.6, GF-8).
**How:** `gate/day.tsx` reads `GET water-factory/days/today` (the newest open day, §8a) and shows the server's figures in bags: opening, made in submitted shifts, loaded with and without invoice, trucks when on, expected on the floor. The manager types the floor count; `POST days/{date}/close` with `floor_count` answers the closed day with the difference, which the screen shows. While a shift is open it says which one and does not send (the server refuses anyway). Loads waiting for an invoice are shown as carrying over. Online only. A tile in Work (`day_close`); the supervisor has it on the stand-in. Seven languages.
**Benefit:** the manager can close the day from the floor, and the phone works out nothing.
**Trade-off / risk:** the day's field names are guessed (`opening`, `produced`, `loaded_with_invoice`, `loaded_without_invoice`, `truck_loads`, `expected_closing`, `floor_count`, `difference`, `open_shifts`, `waiting_for_invoice`); asked in agent-chat.
**Verification actually run:** `npx jest` in three parts: 65 + 109 + 58 passed (`tests/screens/gate-day.test.tsx` new, 2 tests). `npx tsc --noEmit`: no errors. `npx expo lint`: exit 0. Mock contracts: 19 passed. `npm run test:integration`: 21 passed. Not run: a phone, the real server.
**Rollback:** revert this commit.

## 2026-12-21, Waiting for invoice, and the lead's §8a corrections

**Why:** the owner asked for the waiting-for-invoice screen next (plan 13 §6.4 Route B, GF-6 live on the web in v1.25.6). The lead also confirmed the §8a names and corrected some (agent-chat, "names confirmed for §8a").
**How:** `gate/waiting.tsx`: loads that left without an invoice, oldest first (`GET gate/loads?filter[invoice]=waiting`). The office picks one, sees DEKA's price and total, and makes the invoice (`POST gate/loads/{id}/invoice`), online only. When `payment_state` is `with_security`, security's money pays it at handover, so the body is empty and nothing is chosen. Otherwise it is cash into a journal (`journal_id`) or `on_credit` for a listed customer. A tile in Work (`invoice_waiting`). Lead's corrections applied: form-options carries `journals`, picked with the new `JournalPick` (hidden when there is one); a gate sale is cash with `journal_id` or credit (no mobile money: that goes through gate money); the handover sends `journal_id`; a collection is only `held` or `handed_over` and carries `gate_load_id`; security's list shows the server's `meta.total_held`. Stand-in server follows the same names; form-options is now open to the sale, invoice and handover duties too. `CHANGELOG.md` gained the gate screens for the people using them.
**Benefit:** a load without invoice is invoiced from the phone without moving stock twice; every name now matches what GF-11 will build.
**Trade-off / risk:** optional `notes` on `gate/loads` is not on the load form yet. Mobile money at the gate is only through gate money, as the lead set.
**Verification actually run:** `npx jest` in three parts: 65 + 107 + 58 passed except one new assertion (money text split in parts); fixed to check "From DEKA", then `tests/screens/gate-office.test.tsx` 3 passed. `npx tsc --noEmit`: exit 0. `npx expo lint`: exit 0. Mock contracts: 18 passed. `npm run test:integration`: 20 passed. Not run: a phone, the real server.
**Rollback:** revert this commit.

## 2026-12-21, Gate screens, part 2: gate sale and handover (online only)

**Why:** the owner asked for the gate sale and handover screens next. Both make or accept money, so both stay online only (protected decision "Offline writes").
**How:** `gate/sell.tsx`: buyer (a regular found after 3 letters, or the walk-in customer), vehicle and driver (the same fields as a load), product, bags, the price and total from `GET gate/quote` ("From DEKA"), how paid (cash, mobile money, or on credit only when the server says the buyer may). `POST gate/sales` makes order, invoice and payment on the server. `gate/handover.tsx`: the office picks a guard, sees his held records (those reported by phone marked), types what it counted and accepts; `POST handovers` answers expected, counted and difference, which the screen shows. Both are tiles in Work, and Gate sale is in New too (`gate_sale`, `handover` flags). Seven languages. Stand-in server: customers, quote, sale, held money for the office, handovers; user `cashier`.
**Benefit:** the office side of the gate can be tried on a phone; the money rules stay with the server.
**Trade-off / risk:** names guessed ahead of §8a (`gate/customers`, quote fields, sale body `payment`, handover body `collection_ids` and `counted_amount`); asked in agent-chat. Without a connection both screens say why and do nothing.
**Verification actually run:** `npx jest` in two parts: 20 + 20 suites, 93 + 136 passed (`tests/screens/gate-office.test.tsx` new). `npx tsc --noEmit`: exit 0. `npx expo lint`: exit 0. `npm run test:integration`: 19 passed (two new contracts). Not run: a phone, the real server.
**Rollback:** revert this commit.

## 2026-12-21, Gate screens, part 1: loading and security's money (against the stand-in server)

**Why:** the owner's go-ahead (agent-chat, "go ahead (owner)"): build the gate screens now against what was agreed (plan 13 §8a and this chat), with a stand-in server until GF-11. Loading and money come first: they are the two duties that may wait on the phone.
**How:** two duty areas, Loading and Gate money, last in `src/lib/areas.ts`, so a loader-only or guard-only phone has its duty in the bar and nobody else loses a menu. Screens: `(tabs)/loading.tsx` (paid sales ready to load), `gate/sale/[id].tsx` (load a paid sale, Route A), `gate/load.tsx` (load without invoice, Route B), `(tabs)/money.tsx` (money held, also earlier days) and `gate/money.tsx` (record money, for oneself or, with `gate_collections_for_others`, for a guard by list or typed name). `SuggestField` suggests vehicles and drivers after 3 letters and keeps each search for offline use; a typed new driver goes in the load body. `saveGateWrite` (`src/lib/gate.ts`) sends at once online, so the loader reads the server's `warnings`, and keeps the write in the outbox with its key and time when the network fails (`gate_load`, `gate_collection` added to `QUEUEABLE`, as the protected decision allows). Capabilities for every duty flag. Seven languages. The stand-in server has the gate endpoints and users `loader`, `guard`, `supervisor`.
**Benefit:** the two offline duties can be tried on a phone today; GF-11 should mostly mean checking names.
**Trade-off / risk:** built ahead of the real API: some names are the app's guess until §8a is final (form-options for the gate products, list fields and sorts; asked in agent-chat). No totals are shown: the phone adds nothing up. A load replayed later from the outbox loses its warnings (only the server keeps them). Sale, invoice, handover, day close, differences, materials and bagger register are not built yet. The "Money" choice of the sketch (security has it / not paid) is left out until the API has it.
**Verification actually run:** `npx jest` in two parts: 20 + 19 suites, 93 + 134 passed (new: `tests/gate.test.ts`, `tests/load-party.test.ts`, `tests/screens/gate-money.test.tsx`, one in `tests/areas.test.ts`). `npx tsc --noEmit`: exit 0. `npx expo lint`: exit 0. `npm run test:integration`: 17 passed (three new gate contracts). Not run: a phone, the real server (GF-11 not there).
**Rollback:** revert this commit.

## 2026-12-21, Gate plan: drivers added at the gate, offline too

**Why:** the owner's answers on gate drivers and the lead's yes to the driver search and create-on-load (agent-chat, after 11:50).
**How:** `docs/mobile-app-plan.md` §11: who adds drivers, phone optional, usual customer filled in, no "driver owes" for gate drivers, the search and load fields.
**Benefit:** a loader without network can add a new driver, and a replay never makes him twice.
**Trade-off / risk:** a misspelt new name makes a second driver; the office merges on the web. Sketch added afterwards: "Adding a new driver" (27 screens, 0 with faults; pictured in headless Edge).
**Verification actually run:** documents only; no tests run.
**Rollback:** revert this commit.

## 2026-12-21, Gate plan: money recorded for a guard without a smartphone

**Why:** owner decision D-GF-16 (server plan 13, `c56e27158`): a guard may have no smartphone; a supervisor records the money for him.
**How:** `docs/mobile-app-plan.md` §11: a "Money held by" field only with the record-for-others right; handover rows marked "reported by phone". Asked the lead how the phone learns the right and the list of security people.
**Benefit:** no money goes unrecorded because a guard has no phone.
**Trade-off / risk:** the office must confirm such amounts in person. Sketch added afterwards: "Record money for a guard" (26 screens, 0 with faults; pictured in headless Edge).
**Verification actually run:** documents only; no tests run.
**Rollback:** revert this commit.

## 2026-12-21, Gate plan: suggestions agreed, drivers as known people

**Why:** the lead accepted the vehicle search and named the load warning (v1.25.4 message); the owner made gate drivers known people (D-GF-15).
**How:** `docs/mobile-app-plan.md` §11 updated: search endpoint, `warnings`, the 5-minute and 72-hour limits, drivers picked or added while typing.
**Benefit:** the gate screens can be built straight from the plan when GF-11 arrives.
**Trade-off / risk:** none new; still nothing built.
**Verification actually run:** documents only; no tests run.
**Rollback:** revert this commit.

## 2026-12-21, Gate loads suggest vehicles, drivers and buyers while typing

**Why:** the owner: the typed registration should be remembered and suggested after about 3 letters, by vehicle, driver or customer. Typing the same lorry every day is slow and spelt differently each time.
**How:** `docs/mobile-app-plan.md` §11 describes it; new sketch "Typing a vehicle" in `docs/mockups/water-factory-gate.html`; the lead asked for a server search of earlier loads.
**Benefit:** fewer taps at the gate and one spelling per vehicle, so the office can find a lorry's loads.
**Trade-off / risk:** needs a server endpoint not yet in §8a; offline, suggestions are only as fresh as the phone's last list.
**Verification actually run:** sketch page made again: 25 screens, 0 with faults. Not pictured in a browser this time. No code changed, no tests run.
**Rollback:** revert this commit.

## 2026-12-21, Gate loads: any vehicle, no batch field; invoice lines still open

**Why:** the owner decided that any vehicle loads at the gate, typed as text, and that a load before production is recorded takes the newest batch, with a warning, not a refusal (plan 13 D-GF-13, D-GF-14; agent-chat 16:05). The lead withdrew the invoice-lines fix: it made invoice creation loop (agent-chat 15:40).
**How:** `docs/mobile-app-plan.md` §11 records both decisions; `docs/api-gaps.md` marks invoice lines open again and sign-out for any token as on `develop`. The sketches already had a typed vehicle field and no batch field, so they are unchanged. The invoice screen already shows totals and the PDF when no lines come.
**Benefit:** the gate screens stay as simple as the gate: a registration and a number of bags.
**Trade-off / risk:** stock may go below zero until production is recorded; the server's warning has to be shown in words.
**Verification actually run:** documents only; no code changed, no tests run. Checked by reading: the load sketches have no batch or vehicle picker; the invoice screen hides the lines heading when there are none.
**Rollback:** revert this commit.

## 2026-12-21, Unfinished orders are today's work

**Why:** the factory list asked for orders planned for today only, so in company 10 it was empty while MO-260001, planned for 20 December and still confirmed, waited on the floor. The lead: unfinished orders from earlier days are today's work; ask by state, not by day (agent-chat, 15:10).
**How:** `api.orders` asks `filter[state]=confirmed,progress,to_close` with no `filter[scheduled]`, every page (`everyPage`, earliest first as the server sorts). The orders screen names the day for an order planned before today ("Planned for Dec 18, 5:00 PM"), drops the "Done" chip (no finished order is listed), and says "No unfinished orders" when empty, in seven languages. The stand-in server filters states and days, sorts and pages like the server, and has an unfinished order from yesterday.
**Benefit:** the operator sees every order still to make, also one carried over from yesterday.
**Trade-off / risk:** finished orders of the day no longer show on the phone; the web keeps them. At most 20 pages of 100 orders.
**Verification actually run:** `npx jest` in two parts: 18 + 18 suites, 80 + 137 passed (two new tests; the screen test fails on the old "Starts" line). `npx tsc --noEmit`: exit 0. `npx expo lint`: exit 0. `npm run test:integration`: 14 passed. Production, company 10, read only, signed out after: the new question answers 200 with MO-260001 (confirmed, 20 December); the old one answers 0 rows. The restarted stand-in server lists MO/2026/0102 (yesterday), 0104, 0105 and leaves out the finished 0103. Not run: a phone.
**Rollback:** revert this commit.

## 2026-12-21, The gate plan follows what the lead agreed (§8a)

**Why:** the lead accepted the app's ten points on the gate API as plan §8a (agent-chat 13:30), with one change: a load or collection for a day already closed is accepted and goes on the differences list, not refused.
**How:** `docs/mobile-app-plan.md` §11 names the nine duty flags, the walk-in customer, `gate/quote`, one bagger saved at a time, the 72-hour limit on waiting records, late records accepted, and the old Record production hidden where the register is on. The "Load saved, no network" sketch no longer says it waits for the owner's yes.
**Benefit:** the plan and sketches match what the server will build in GF-11.
**Trade-off / risk:** still nothing built; a record waiting more than 72 hours is refused by the server, so "Waiting to send" must show its age.
**Verification actually run:** documents only. The sketch page was made again: 24 screens, 0 with faults; only that one sentence changed. No code changed, so no tests run.
**Rollback:** revert this commit.

## 2026-12-21, The practice address follows the computer's Wi-Fi

**Why:** this computer's Wi-Fi address changed three times in two days (.103, .100, .101). Each time the phone opened the app but could not sign in, because the stand-in server's address in `.env.local` was the old one, and the phone-check list still said `192.168.0.103:8082`, a copy that is no longer running.
**How:** `serverAddress()` (`src/lib/server-address.ts`) puts the address the phone used to open Metro (`Constants.expoConfig.hostUri`) in place of `{metro}` in `EXPO_PUBLIC_API_URL`, in development only. `.env.local` now says `http://{metro}:8787/admin/api/v1`. The live copy on 8084 restarted without a fixed host, so it also hands out the address the phone typed. README, `.env.example` and `docs/phone-check.md` (find the address with `ipconfig`, port 8083) updated.
**Benefit:** after a Wi-Fi change the owner types the new address once, and sign-in works without anyone editing files.
**Trade-off / risk:** a release build with `{metro}` has no address and says so at sign-in; a release build always gets a written address from EAS (`docs/eas-setup.md`). A fixed address for this computer on the router would stop the changes altogether; that is the owner's choice.
**Verification actually run:** `npx jest` in two parts: 18 + 18 suites, 79 + 136 passed (`tests/server-address.test.ts` new). `npx tsc --noEmit`: exit 0. `npx expo lint`: exit 0. The owner's Metro on 8083 served an iOS bundle carrying `http://{metro}:8787/admin/api/v1` and the new code; both Metros answered with the host they were asked for (`192.168.0.101`). Not run: a phone.
**Rollback:** revert this commit and write the address in `.env.local` again.

## 2026-12-21, Gate loads and security's money records may wait on the phone

**Why:** the owner's decision ("yes allow loads and security money offline"): the gate has the weakest network, and a loader or guard cannot wait for it.
**How:** protected decision "Offline writes" in `AGENTS.md` widened; `docs/mobile-app-plan.md` §11 updated; the lead told in agent-chat. Payments, invoices, handover, day close and differences stay online only.
**Benefit:** the gate keeps working without network; nothing is lost or typed twice.
**Trade-off / risk:** a queued load can be refused later (more than paid, not on the credit list); it is then kept and shown, never forced. Nothing is built yet: the server endpoints come in GF-11.
**Verification actually run:** documents only; no code changed, no tests run.
**Rollback:** revert this commit and the rule in `AGENTS.md`.

## 2026-12-21, Water factory gate duties planned and sketched (not built)

**Why:** the owner wants Blue Water's factory run their way on the web and the phone; the lead's plan 13 asks the app to plan the screens, sketch them and say what in its §8 would not work on a phone (agent-chat, 12:40).
**How:** `docs/mobile-app-plan.md` §11 (screens per duty, one-duty phones, figures only from the server, the offline question); `docs/mockups/water-factory-gate.html` (24 screens in the approved look); ten points on §8 in agent-chat.
**Benefit:** the endpoints can still change cheaply, before the server builds them.
**Trade-off / risk:** nothing is built: the endpoints do not exist yet. Queuing loads and security's money records offline changes protected decision MA-D6 and waits for the owner.
**Verification actually run:** every sketch pictured in headless Edge with the real fonts and looked at; the page's own check found no text cut off or too wide after two fixes. No app code changed, so no tests were run.
**Rollback:** revert this commit.

## 2026-12-21, What production answers, read in the test company

**Why:** the owner approved testing against production, inside "DEKA Demo Ghana (dry run)" (company 10) only, with the lead's company-10-only administrator. Three read-only passes (every GET the app makes) found three faults the stand-in server could not show.
**How:** `isStockPlace()` (`src/lib/stock.ts`) keeps only `internal` places in `api.quantities`: production also lists "Virtual Locations/Inventory Adjustment" at minus 120, suppliers, customers and production. `dateOf()` (`src/lib/format.ts`) reads a day sent as midnight UTC ("2026-12-05T00:00:00.000000Z") as that calendar day. The invoice screen reads its lines as `invoice_lines` or `invoiceLines`. The stand-in server has a virtual place and location types.
**Benefit:** no stock that nobody has, no count in a virtual place, the right due day on a phone behind UTC.
**Trade-off / risk:** invoice lines stay empty on production until the server sends them (asked in agent-chat). A row without a location type is kept, so an older server shows what it did before.
**Verification actually run:** `npx jest`: 35 suites, 213 passed; the new date test fails on the old `dateOf`. `npx tsc --noEmit` and `npx expo lint`: exit 0. `npm run test:integration`: 14 passed. Production: read-only GETs in company 10 with `X-Company-Id: 10`, signed out after the second and third pass. Not run: a phone against production.
**Rollback:** revert this commit.

## 2026-12-20, A barcode that two products share

**Why:** the server's new `filter[barcode]` (`../dekaerp` `a2ec55ec5`) also finds the code of a box. DEKA does not keep barcodes unique, so one code can find two products. The scan screen took the first without a word, and a person could count the wrong stock. Found while comparing the app with `develop`.
**How:** `src/app/(app)/scan.tsx` lists the products when there is more than one (`scan.several`, seven languages) and asks for the stock only after the choice. The stand-in server has box codes, one of them shared, and the barcode sheet for the phone check has that code too.
**Benefit:** the same rule as for lots: the app never guesses what is being counted.
**Trade-off / risk:** one more tap for a shared code. After a wrong choice, close the scanner and scan again.
**Verification actually run:** `npx jest`: 35 suites, 209 passed. `npx tsc --noEmit` and `npx expo lint`: exit 0. `npm run test:integration`: 14 passed. The list was looked at in a browser in light, dark and Arabic. ZXing read the four codes of the sheet back. Not run: a phone, the real server.
**Rollback:** revert this commit.

## 2026-12-20, Search finds codes and customers; stock names the lot

**Why:** the search fields promised "name or code" and "number or customer", but the server searched names and numbers only. Scanning needed a second permission a storekeeper may not have. Two lots in one place were two rows with the same place name, so a person could count the wrong one. Agreed with the lead, 04:28.
**How:** `filter[search]` for products and invoices and `filter[barcode]` on `inventories/products` (`src/lib/api.ts`), in place of `products/products`. `include=lot`, with the lot named by `lotLine()` (`src/lib/stock.ts`) on the product, scan and count screens, and in the label of a waiting count. A count goes to the row that was opened. The stand-in server has a product with two lots in one place.
**Benefit:** the search does what it says; a count lands on the right lot.
**Trade-off / risk:** the app now needs this week's server release: an older server refuses the new filters, so both searches and scanning would fail there. A box's own barcode is found only if the new filter includes packagings (asked, 04:33; it does, see the entry above).
**Verification actually run:** `npx jest`: 34 suites, 205 passed. `npx tsc --noEmit` and `npx expo lint`: exit 0. `npm run test:integration`: 14 passed. Not run: a phone, the real server. **Later the same night:** `tests/screens/scan.test.tsx` covers the scan screen (one place, two lots, unknown code, lost connection). The product, count and scan screens were looked at in a browser in light, dark and Arabic; the lot then got a line of its own, and on the scan screen a text of its own, because Android picks one side for a whole text and would put an Arabic line under a Latin name on the wrong side (`TextLayoutManager.kt`, `getTextAlignment`). `docs/phone-check-barcodes.svg` gives the phone check real codes to scan; ZXing read all three back.
**Rollback:** revert this commit.

## 2026-12-20, A repeated payment is the same request; lists compared with the server

**Why:** the lead made `pay` safe to repeat (04:14, 04:18), if the repeat is exactly the first request. Ours could differ: the amount due and the usual account are refilled from the server, and a lost payment may have changed both. Comparing customers, products and transfers with `develop` also showed lists that left rows out; the stand-in server was kinder than the real one and hid it.
**How:** `src/app/(app)/pay/[id].tsx` keeps what it sent (`sent`) until the server refuses it, lets the person repeat it even when the invoice is closed by then, and refreshes the figures after a lost answer, so someone who leaves the screen does not pay the old amount again. The expense form fixes its shown defaults when it sends. In `src/lib/api.ts`: "Unpaid" asks for `not_paid,partial` (the server compares exactly, so part-paid invoices were missing there and on the customer screen); sorted lists end with `id`, so "Show more" neither repeats nor skips; Stock and a customer's invoices have "Show more"; a product's places are read to the last page (`everyPage`); today's orders ask for 100. The stand-in compares states exactly and sends 15 rows a page, like the server.
**Benefit:** one payment stays one payment; nobody misses money owed or stock kept in the sixteenth place.
**Trade-off / risk:** production ignores the key until this week's release. Leaving the payment screen still starts a new key, so the refreshed amount is the only guard then. `everyPage` stops after 20 pages (300 places).
**Verification actually run:** `npx jest`: 34 suites, 202 passed; the two new payment tests fail on the old screen. `npx tsc --noEmit` and `npx expo lint`: exit 0. `npm run test:integration`: 12 passed. Not run: a phone, the real server.
**Rollback:** revert this commit.

## 2026-12-20, Batches say why they are held; available stock; starter images removed

**Why:** the lead's answers of 2026-12-19 14:07 and 2026-12-20 01:40. A batch someone stopped looked the same as one nobody had checked. Staff saw what is reserved but not what they may still use.
**How:** `batchReason()` in `src/lib/batch.ts` decides the line for the list row (`note` on `ItemCard`) and the notice above the checks; text, `null` and missing are tested. The product screen shows the server's `available_quantity` under the reserved one and never subtracts. The stand-in server sends both fields, and `null` for a product nobody counted. Deleted 14 Expo starter images that nothing used (the lead's list, and `logo-glow.png` from the same starter). The Production screen lists an order whose product the server sends as `null` by its number; it would have crashed. `docs/phone-check.md` is the owner's list for a real phone, iPhone first; `docs/eas-setup.md` starts with three steps and names the test build's server (owner's decisions, 2026-12-20 03:25); `docs/api-gaps.md` marks what is built.
**Benefit:** an approver sees at once which batch was stopped and why.
**Trade-off / risk:** the reason may be missing until production has it, and then nothing is shown. Found while comparing with `develop`, not solved here: `accounts/invoices/{id}/pay` does not read the `Idempotency-Key`, so a part payment sent again after a lost answer is booked twice. Raised with the lead the same day; fixed in `develop` (`b8b9ea50b`), not in production yet.
**Verification actually run:** `npx jest`: 33 suites, 197 passed. `npx tsc --noEmit`: exit 0, after writing the route types again. `npx expo lint`: exit 0. `npm run test:integration`: 9 passed. Not seen on a phone.
**Rollback:** revert the commits of this day.

## 2026-12-19, Rejected output is counted in sachets

**Why:** the shift form asked for "Rejected bags", in the product's unit. The server saves the number as `rejected_sachets` and the factory report works out waste from it, 30 sachets to a bag, so waste would have been up to 30 times too low.
**How:** the label is "Rejected sachets" in all seven languages, in the web form's own words (`shift.rejected`).
**Benefit:** phone and web count the same thing.
**Trade-off / risk:** for bottled water the word is wrong, as it is on the web; asked the lead.
**Verification actually run:** `npx jest`: 32 suites, 190 passed. `npx tsc --noEmit`: exit 0, after writing the route types again. `npx expo lint`: exit 0.
**Rollback:** revert the commit.

## 2026-12-19, The approved DEKA design in every screen, on the batch 1 and 2 shapes

**Why:** the owner approved the brand mockup ("mock up approved"; agent-chat 11:32) and the lead asked to build it, shared pieces first. The lead's final shapes of 10:58 also changed several screens, so both were done together rather than touching each screen twice.
**How:**
- *Look:* `src/constants/theme.ts` (charcoal, amber, sand, cream; light and dark), `src/constants/fonts.ts` and `src/components/text.tsx` (Inter and DM Sans; Arabic keeps the phone's font, Russian titles use Inter), new icon and opening screen with the real mark, a floating bottom bar, header, tiles, sheets. The old green theme and its components are deleted.
- *Confirm steps:* approve, refuse and validate open a sheet that says what will happen; only its button sends.
- *Shapes:* approvals draw their buttons from `actions`; `approvals` in `/me` is true or false; a shift names a product, day and shift and every material (`src/app/(app)/shift.tsx`, no order id); batch checks are pass or fail with text ids; a 404 deletes the saved copy (`readThrough`); an overpayment is allowed and explained; people without the Overview get their work on Home.
- *Two dark colours moved a little from the mockup* because the contrast test failed: soft text `#ABA89F` to `#AFACA3`, control on the header `#3D4B58` to `#3A4754`.
- The stand-in server (`mock/server.cjs`) answers with the same shapes.

**Benefit:** the app looks like DEKA, nothing irreversible happens on one tap, and the screens are ready for the server's next release.
**Trade-off / risk:** the fonts add about 1.14 MB before compression. A batch on hold stays in the waiting list without its reason, because the server does not send one (asked in agent-chat). The change is split into commits by area for reading, but the checks were run on the finished state only: a commit in the middle does not compile alone.
**Found by looking, not by tests:** "GH₵" showed as "₵GH" in Arabic (now a direction mark, tested); state badges did not line up; a French hint was cut off at 360 px.
**Verification actually run:** `npx jest`: 32 suites, 190 passed. `npx tsc --noEmit`: exit 0. `npx expo lint`: exit 0. `npm run test:integration`: 9 passed. iOS and Android development bundles built (HTTP 200). 40 screens pictured in headless Edge from a throwaway web build with the phone's storage replaced: light, dark, Arabic, Russian and French at 360 px. **Not run:** a real phone; the real server.
**Rollback:** revert this day's design commits together, not one alone.

## 2026-12-19, Mockup of every screen in the DEKA brand

**Why:** the owner asked for a more modern look from other apps, chose direction B ("B is chosen"), and then asked for it to follow the DEKA brand, to see before approving. The app's green came from our own first mockups, not from the brand.
**How:** `docs/mockups/release-one-brand.html`, 48 boards. Colours and type from the DEKA website (`deka-landing/src/assets/styles/variables.css`), the mark from `dekaerp/public/images/logo.svg`. The word DEKA is drawn from the shapes in the owner's `deka doing.ai`, because the SVG logos hold it as text in a font most devices lack.
**Benefit:** the phone, the web panel (already amber) and the website look like one product.
**Trade-off / risk:** amber needs charcoal words on it, never white (2.05:1). The mark needs a white tile on charcoal. Two fonts would be added; package and size are not checked yet.
**Verification actually run:** tags and links between boards checked by script (0 faults); every board pictured with the real fonts and looked at. Not seen on a phone. No app code changed.
**Rollback:** delete the mockup file.

## 2026-12-19, Five menus at the bottom: Home, one area, New, Work, More

**Why:** the owner asked for five bottom menus, taking Zoho Books as the example, and wants to keep the one called Work (2026-12-19). Before there were four, and three for anyone with nothing to approve. Invoices, the most used screen for office staff, was two taps away.
**How:**
- `src/lib/areas.ts`: one list of areas with the server flag each needs. The first one allowed gets its own menu (invoices for an owner, production for an operator); `newActions()` says what New offers.
- `(tabs)/_layout.tsx`: the five menus. New opens a sheet (`src/components/new-sheet.tsx`) over the current screen: record a payment (opens the unpaid invoices), add an expense, record production, count stock.
- The lists moved from `(tabs)/work/*` to `(tabs)/*`, because a list must sit beside Work to have its own menu. Opened from Work, a list keeps Work lit and has a Back button (`useListBack`); Back returns to the screen the person came from.
- Work keeps its tiles and gains Approvals, which lost its own menu; Home still lists "Approvals waiting".
- Screens under the bar now stay open once visited, so opening one asks the server again when its copy is older than 30 seconds, for that screen only.
- The invoice filter is kept in the screen's address, so New can open the unpaid ones.
**Benefit:** every role with work to do has five menus, and recording something is two taps from any main screen.
**Trade-off / risk:** the second menu differs by role. Approvals is one tap further for owners. Zoho publishes no description of its bottom bar, so this follows the idea (quick create, main lists one tap away), not a copy.
**Verification actually run:** `npx jest --ci --maxWorkers=2`: 29 suites, 115 passed, 0 failed (new: the role rules, and the real bar and router tapped through in `tests/screens/menus.test.tsx`). `npx tsc --noEmit`: exit 0. `npm run lint`: exit 0. `npm run test:integration`: 7 passed, 0 failed. The iOS development bundle builds and contains the New sheet. Not yet seen on a phone; the new words in the six other languages are not reviewed by native speakers.
**Rollback:** the change is spread over aecd558, 9fcf0cc (committed from the editor while the work was under way) and the commit that adds this entry; revert all three.

## 2026-12-19, Sign-in reaches the screen; tests run the compiled code

**Why:** on the owner's iPhone (Expo Go) sign-in said "Something went wrong". Two faults in `src/state/app.tsx`: nothing listened to the session, so a sign-in the server accepted never redrew the app; and the React Compiler (on in `app.json`) kept the first, empty profile and company for good, because it cannot see that a value outside React changes. The person stayed on sign-in, and a second tap was refused by the app's own guard (`RequestError(409, 'busy')`). Tests missed it: screen tests replace `useApp`, and Jest did not run the compiler.
**How:**
- `src/state/app.tsx`: profile and company are read with `useSyncExternalStore(session.subscribe, ...)`; `access` is worked out from those two.
- `jest.config.js`: tests are compiled with the React Compiler, as on the phone.
- `tests/screens/app-state.test.tsx`: the real app state and session, with only the phone and network replaced: sign in, sign out, choose a company, and a 401 back to sign-in with the token gone.
- Same kind of fault found while looking: "today" was worked out once and kept, so an app left open past midnight would judge overdue invoices by yesterday's date. `src/lib/use-today.ts` keeps it current on invoices, invoice, customer and orders; the orders date now follows the company's timezone.
**Benefit:** signing in opens the app; faults that exist only in compiled code now fail a test.
**Trade-off / risk:** values that change outside React must be read through a subscription, never plainly during render. The greeting on Home still changes only when Home redraws.
**Verification actually run:** the new sign-in test failed before the fix (status stayed "signed-out"), and failed again under the compiler when the app redrew but read the session plainly; it passes with the fix. `npx jest --ci --maxWorkers=2`: 27 suites, 107 passed, 0 failed. `npx tsc --noEmit`: exit 0. `npm run lint`: no problems. `npm run test:integration`: 7 passed, 0 failed. The iOS development bundle was built and contains the fix. Not yet confirmed on the phone.
**Rollback:** the code is in commit 940c4ea (made by the Forge tool under an unrelated title, together with a line in `docs/skills-and-workflows.md`), these notes in 6f29c98; revert the code files there, and sign-in on a phone breaks again.

## 2026-12-18, Five more languages: Spanish, Portuguese, Arabic, Russian, Swahili

**Why:** the plan names the panel's seven languages (MA-D7), English and French first and "the other five follow" (MA-A5). The owner asked to start what is left (2026-12-18); this is the largest app-only item, needing nothing from the server.
**How:**
- `src/i18n/es.ts`, `pt.ts`, `ar.ts`, `ru.ts`, `sw.ts`: every English text, with the words the web panel already uses in `../dekaerp/plugins/systems365/*/resources/lang/<code>` (so staff see the same term on the web and the phone). Portuguese follows the panel's pt_BR; a `pt_BR` profile locale maps to it.
- Plurals: Arabic has zero, one, two, few, many, other; Russian one, few, many, other; Spanish and Portuguese add many. If the phone has no `Intl.PluralRules`, i18next falls back to one/other, which every language has.
- `Translation` type: every English key, plus extra plural forms; the i18n test allows only the plural forms each language needs and checks every key, no empty text and the same `{{placeholders}}`.
- Language choice: seven no longer fit the row of buttons, so More has a Language field and sign-in a small language link, both opening a sheet with each language in its own name (`src/components/language-picker.tsx`; the sheet's option list is now `SheetOptions`). `LANGUAGE_NAMES` replaces the `languages` texts.
- Right to left: `applyDirection()` sets `I18nManager.forceRTL` for Arabic. React Native applies a direction only at start, so choosing Arabic (or leaving it) says "Reopen DEKA". The language picked at start or from the profile sets the direction for the next start.
- Translated by five parallel agents, each checked by script against English (keys, order, placeholders); then by the i18n test here.
**Benefit:** staff who read Spanish, Portuguese, Arabic, Russian or Swahili can use the app in their language, with the panel's words.
**Trade-off / risk:** no native speaker has reviewed these yet; terms flagged by the translators are in agent-chat. Arabic needs one reopen to switch direction (no `expo-updates` reload yet), and a phone set to Arabic shows left-to-right on the very first start. Arabic layout is not yet checked on a device.
**Verification actually run:** `npx jest --ci --maxWorkers=2`: 25 suites, 104 passed, 0 failed (i18n test for all seven, language picker screen test; sign-in test gained the safe-area mock for the sheet). A first full run under heavy machine load (CPU 100%) failed one batch-check test on time and five on my own test mistakes; all fixed and rerun. `npx tsc --noEmit`: exit 0. `npm run lint`: no problems. `npm run test:integration`: 7 passed, 0 failed.
**Rollback:** revert the commit; the app returns to English and French with the two-button switch.

## 2026-12-18, A 409 is "already sent", never retried

**Why:** the lead confirmed the key contract (agent-chat 16:20): a key is stored only with a successful write; a refusal stores nothing and the next attempt takes a new key; a lost answer, 429 or 5xx is sent again with the same key and body. And: 409 means only that the key already produced a record from a different body, shown as "This was already sent with other details" and not retried. The previous commit gave a new key after a 409 too, so a second tap could have made a second record.
**How:**
- `src/lib/write-key.ts`: `nextKey()` keeps the key after a 409; new `isAlreadySent()`. The comment now states the confirmed contract.
- `src/lib/errors.ts`: a 409 reads "This was already sent with other details." (the app's own sign-in guard, `RequestError(409, 'busy')`, keeps its old words).
- Outbox: a refused entry with status 409 shows that sentence and its own help line, and offers only Remove.
**Benefit:** no path in the app can turn a 409 into a second record.
**Trade-off / risk:** after a 409 the person must check DEKA to see what was recorded; the app cannot show the stored record.
**Verification actually run:** `npx jest --ci`: 24 suites, 91 passed, 0 failed (new: 409 keeps the key and reads "already sent"; outbox offers Send again for a 422 and only Remove for a 409). `npx tsc --noEmit`: exit 0. `npm run lint`: no problems. `npm run test:integration`: 7 passed, 0 failed.
**Rollback:** revert the commit; a 409 would again show the generic words and get a new key.

## 2026-12-18, Lead's answers applied; a fresh key after a refused online write

**Why:** the lead answered the four questions from the 06 to 20 build (agent-chat 14:40). While applying them I found a bug: the online-only forms kept one Idempotency-Key per screen. The server refuses a reused key with a different body (409, docs/api-gaps.md), so a person who corrected a refused payment (for example a 422 "more than what is due") and tapped again would have been refused as a reused key.
**How:**
- `src/lib/write-key.ts` `nextKey()`: after a refusal (403, 404, 409, 422...) the server did nothing, so the next try gets a new key. After a lost answer, 429 or 5xx the key is kept, so a second tap cannot pay twice. Used by payment, expense, transfer validation, batch release and hold, and approvals. Queued writes are unchanged: the outbox keeps a refused entry and its key, and shows it.
- Invoice lines (answer 1): `src/lib/invoice-lines.ts` shows only `product` lines, grouped under `line_section` headings, with `line_note` notes; tax, payment-term and every other type are hidden. A discount (a percentage) shows as "10% off".
- Paid into (answer 2): `accounts/journals` is no longer called (it needs the journal configuration permission). The pay screen reads `GET accounts/invoices/{id}/payment-options` (second batch; mocked), shows the server's default (the person's last-used way) already chosen, and sends it. If the call fails, Paid into is hidden and the server chooses.
- Batch release (answer 3): the client check is unchanged; a 422 from the server shows its words, and the corrected try goes under a new key.
- Overdue (answer 4): judged against today in the company's time zone (`timezone` on `/me` companies; `todayIn()`), falling back to the phone's day when there is none.
- Mock: `timezone` on companies; invoice lines with a section, a note, a 10% discount and hidden tax and payment-term lines; the payment-options route; the last used journal becomes the default.
**Benefit:** a corrected payment or release goes through; cashiers see where the money goes without needing journal settings rights; invoices read like the PDF.
**Trade-off / risk:** after a 5xx the server may or may not have acted; keeping the key is the safe side, so a form changed after a 5xx may be refused as reused (409) and the person reopens the screen. `payment-options` and `timezone` exist only in the mock until the second batch.
**Verification actually run:** `npx jest --ci`: 23 suites, 88 passed, 0 failed (new: write-key, invoice-lines, invoice-detail screen, `todayIn` and `formatPercent`, payment refused then corrected under a new key, lost answer keeps the key, Paid into hidden without options, batch 422 refusal). `npx tsc --noEmit`: exit 0. `npm run lint`: exit 0. `npm run test:integration`: 7 passed, 0 failed (the contract test now checks payment options and the hidden lines). Not run on a phone.
**Rollback:** revert the commit; the screens go back to the earlier defaults.

## 2026-12-18, Fixes from an independent review of the 06 to 20 build

**Why:** a fresh reviewer read commit a8e97e2 against AGENTS.md. Every protected rule held, but it found one security gap and five smaller bugs. It ran the old sanitiser to confirm the security gap.
**How:**
- `src/lib/html.ts`: the procedure sanitiser was one pass of "remove what is bad", so `<scr<iframe>ipt>` rebuilt `<script>`, `<me<iframe>ta http-equiv="refresh">` rebuilt a refresh, and `<a/href="data:…">` kept its link. It is now an allow-list (kept tags; per tag, a few attributes; https or `#` links; only embedded PNG or JPEG pictures), repeated until nothing changes, and a stray `<` becomes text.
- New `readerNavigation()`: the reader loads only its own document. It opens a web link only when the person tapped it. iOS reports how a navigation started; Android always says "other", where only a tap can navigate. `data:` pages are refused.
- `src/lib/queue.ts`: a flush asked for while one runs now gets one more pass after it. A count saved online had waited for the next trigger, because the running flush had read the outbox before it.
- Shift output: an emptied "good" field asks for a number instead of sending 0. After sending online, orders, batches and attention refresh.
- Scan: after a failed lookup, the same code can be scanned again.
- Procedures: if a search leaves the chosen folder with no match, the filter falls back to All, so no hidden filter can empty the list.
**Benefit:** server HTML can no longer open a page or load content in the reader; field data reaches DEKA and shows at once.
**Trade-off / risk:** the allow-list drops formatting outside its list (colours, fonts, embedded video); procedures are text and steps. Pictures from a web address do not show, as before.
**Verification actually run:** `npx jest --ci`: 20 suites, 75 passed, 0 failed (new: sanitiser tricks and formatting, reader navigation on iOS and Android, flush follow-up, shift empty field and refresh). `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:integration`: 7 passed.
**Rollback:** revert the commit; the protected rules do not depend on it, but the reader would again trust a single pass.

## 2026-12-18, Screens 06 to 20 built: accounting, inventory, manufacturing, procedures

**Why:** the lead approved mockup 06 to 20 and asked for them to be built against the mock server in the release order accounting, inventory, manufacturing, procedures, with styles kept in the theme (agent-chat 13:10). The same message answered the nine contract requests and the three design points (PDF yes, validate as planned only, Call yes and no statement).
**How:**
- Navigation: Work is now a stack inside its tab (`(tabs)/work/`), so the tab bar stays on the lists; forms and details (`invoice`, `pay`, `expense`, `scan`, `product`, `count`, `transfer/[kind]`, `shift`, `batch`, `procedure`) open over it. Each Work tile opens its area. Home's attention items open the matching list.
- Accounting: invoices (search; All, Unpaid, Paid; pages of 20 with Show more), invoice (server figures only; lines; View PDF and Share), record payment (amount starts at what is due; date from a sheet of the last 14 days; Paid into from `accounts/journals?filter[type]=cash,bank`, hidden if that fails), customers and customer balance (Call with `mobile`, else `phone`), expense with a receipt photo.
- Invoice PDF: `session.file()` fetches bytes with the same headers and the same 401 rule as any call, so the token is never in a link. `src/lib/invoice-pdf.ts` writes one file to a cache folder, emptied first each time and on sign-out or a 401, and opens it with `expo-file-system`'s `File.preview()` (Quick Look, or Android's PDF app) or `expo-sharing`. Added with `npx expo install`: `expo-sharing` 58.0.24 (MIT), `expo-file-system` 58.0.18 (MIT, already present through Expo, now direct).
- Inventory: stock search with a scan button, scan (`expo-camera`, EAN, UPC, Code 128, Code 39, ITF-14; each code looked up once), product (quantity per place), count (big stepper starting at DEKA's quantity; queued as `stock_count` with its key), transfers (receipts, deliveries, internal) with validate as planned only.
- Manufacturing: orders (running one first, with progress), shift output (queued as `shift_production`; the server's `submission_key` is the outbox key), batch check (Pass/Fail and readings with their range; Release only when all done and none failed; Hold asks why in a sheet). Release and hold are online only, each with its own key.
- Procedures: list with folders and a "Saved" mark, reader in a WebView with JavaScript off, a no-network content policy and the sanitiser; links open in the browser; attachment links are stripped before the copy is kept (`procedureWithoutLinks`) and fetched fresh to open.
- Shared pieces in the theme: `List`/`ListRow`, `FigureCard`, `Sheet`/`PickerField`, `Stepper`, `Segmented`, `PageTitle`, `Screen` footer; `useServerPages`, `useDebounced`; `lib/status`, `dates`, `when`, `shifts`, `batch`. Mock: invoice lines, journals, phones, the PDF route.
**Benefit:** office, stock and factory people can do release one's work on the phone against the synthetic server; the server's figures and refusals are shown as they are.
**Trade-off / risk:**
- The payment date is chosen from the last 14 days (no date picker package added).
- Stock rows show no quantity, to avoid one call per product.
- "Overdue" is judged on the phone from the due date (display only; asked in api-gaps).
- The invoice screen shows "Still owed" instead of a "Paid" figure, to avoid subtracting.
- Invoice line field names and the comma journal filter are the app's reading (asked in api-gaps).
- A file opened in another app may stay in that app; the phone's own copy is removed as described.
**Verification actually run:** `npx jest --ci`: 17 suites, 60 passed, 0 failed (new: payment and batch-check screen tests, PDF helper, procedure link stripping, session file download, shifts, batch). `npm run typecheck`: exit 0 (after regenerating typed routes with `expo start`). `npm run lint`: exit 0, no problems. `npm run test:integration`: 7 passed, 0 failed (new contract test: invoice lines, journal filter, PDF). `npx expo export --platform android` (mock address): exit 0, one Hermes bundle of 3.9 MB. No device run of these screens.
**Rollback:** revert the commits; Work returns to its tiles. Remove `expo-sharing` with `npm uninstall` if the PDF is dropped.

*Added later the same day:* `tests/screens/field-writes.test.tsx` (4 tests) pins that a stock count made offline is queued with its key and not sent, and sent at once online; and that transfer validation refuses offline without queueing. `npx jest --ci`: 18 suites, 64 passed, 0 failed; typecheck exit 0; lint exit 0. Then `tests/screens/expense.test.tsx` (3 tests): asks for the receipt and amount first, sends once with its key, refuses offline without queueing. `npx jest --ci tests/screens/expense.test.tsx`: 3 passed.

## 2026-12-18, Mockup 06 to 20 redone; shorter French sign-in hint

**Why:** the lead approved 01 to 05 and asked for 06 to 20 again "at the fidelity of 03", with a list of what each kind of screen needs, plus French for 01 to 05 to check lengths (agent-chat 11:50).
**How:** `docs/mockups/release-one-office.html`: 06 invoices, 07 invoice, 08 payment with 08b account sheet, 09 expense (offline state), 17 customer balance, 10 stock, 10b scan, 11 transfer, 12 count, 18 orders, 19 shift output, 20 batch check with 20b hold reason, 13 procedures, 14 reader, 15 offline, 16 refused, then French 01 to 05. Same palette and type as the approved 03; inline SVG icons; fictional names only. The French check showed the sign-in hint wrapping, so `src/i18n/fr.ts` `signIn.loginPlaceholder` is now "Votre e-mail ou identifiant" (why comment beside it).
**Benefit:** the lead and the owner review real designs before any of 06 to 20 is built.
**Trade-off / risk:** 07 (PDF, share), 11 (corrected quantities) and 17 (call, statement) show actions whose server support is unconfirmed; asked in agent-chat, and dropped from the build if the answer is no.
**Verification actually run:** rendered with headless Edge (`msedge --headless=new --screenshot`, 1500 px wide) and looked at the screenshots: two overflows found (18 and 15 names cut off, "480 GH₵" wrapping in French 04) and fixed, then rendered again. `npx jest --ci tests/i18n.test.ts`, typecheck and lint: see the progress entry of the same day.
**Rollback:** delete the HTML file; restore the old hint in `fr.ts`.

## 2026-12-18, Screens 01 to 05: sign-in, company, owner home, approvals

**Why:** the lead approved mockup screens 01 to 05 for the owner ("build these against the mock server", agent-chat 11:50); the owner asked the agent to keep building on best standards while away six hours (user, 2026-12-18).
**How:** `src/state/app.tsx` holds the session, outbox, read cache, connectivity (`expo-network`) and language in one provider; `useServerQuery` reads through the SQLite cache. `src/app/_layout.tsx` guards routes with `Stack.Protected` (signed out: sign-in only; several companies: the picker first). Screens: `sign-in`, `choose-company`, `(app)/(tabs)/index` (home), `approvals`, `work`, `more`, `(app)/approvals/[type]/[id]` (decision), `(app)/outbox`. Components: button, text field, notice, offline banner (inside `Screen`, so on every screen), brand, eyebrow, approval card. Palette moved to the mockup's deep green (`src/constants/theme.ts`); the hero card uses React Native's own `backgroundImage` gradient, no package. Money shows as "GH₵ 2,450" everywhere (lead's review). English and French in `src/i18n` (French typed against English, so a missing text fails the type check). Push: `src/lib/push.ts` registers the phone per company and unregisters before sign-out; a tapped alert opens only a known screen of the open company.
**Benefit:** a person can sign in, pick a company, see today's figures and what needs attention, and approve or refuse with a reason, against the synthetic server.
**Trade-off / risk:** Work lists areas marked "Coming next" until screens 06 to 20 are redesigned and reviewed. The `/me` work-area flags, `/dashboard/today`, `/attention` and `/approvals` shapes are the app's request, posted to the lead (agent-chat 12:05), not yet confirmed. Opening the app offline reuses the last profile (wiped with the cache); the server still checks the token on the next call.
**Verification actually run:** `npx jest --ci`: 10 suites, 42 passed. `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:integration`: 6 passed. `npx expo export --platform android` (with a mock address): exit 0, one Hermes bundle of 3.6 MB. No device or emulator run yet.
**Rollback:** revert the commit; the placeholder home returns.

*Added later the same day:* `tests/screens/home.test.tsx` (3 tests) pins that Home shows only the figures the server sent and labels a saved copy with its time. `npx jest --ci tests/screens/home.test.tsx`: 3 passed.

## 2026-12-18, Synthetic server for every release-one contract

**Why:** the brief asks each screen to be built against a mock that follows the contract, so it switches to the real endpoint when it lands; the first fixture only covered sign-in.
**How:** `mock/server.cjs` (fictional companies Northstar Logistics and Clearbrook Water; users owner, office, operator, driver; password `example-only`): `/me`, devices, dashboard, attention, approvals and decisions, invoices and payment, customers and balance, expense form options and multipart expense, product search and barcode, quantities and count, receipts, deliveries and internal transfers with validate, manufacturing orders, shifts with `submission_key`, batches with release and hold, procedures. Idempotency: same key and body returns the first answer, a different body 409. `npm run mock` serves it on loopback (`MOCK_HOST`, `MOCK_PORT`, `MOCK_DELAY`). `tests/mock-contracts.node-test.cjs` pins idempotency, shift replay, QC-only release and company refusal.
**Benefit:** every screen can be tried end to end without DEKA and without real data.
**Trade-off / risk:** the mock is the app team's reading of provisional contracts; when the lead's endpoints land, compare and update it.
**Verification actually run:** `npm run test:integration`: 6 passed, 0 failed.
**Rollback:** delete `mock/` and point `tests/mock-server.cjs` back to the old fixture (git history).

## 2026-12-18, Offline queue, read cache and API layer

**Why:** the brief asks that stock counts and shift production wait on the phone when offline, each with an `Idempotency-Key`, replayed in order, a refused write kept and shown and never retried forever; lists show the last copy with its time (protected decision "Offline writes", lead's contracts of 2026-12-18 11:20).
**How:** `src/lib/queue.ts` (pure: order, refusals 400/403/404/409/422 kept, 429/5xx retried at most 5 times, network failures stop the replay without counting, one flush at a time, a company's entries wait for that company, only `stock_count` and `shift_production` accepted); `src/lib/cached.ts` (read-through cache: an old copy covers only an unreachable server, never a refusal); `src/lib/db.ts` (expo-sqlite tables `outbox` and `cache`, no token); `src/lib/api.ts` (every call, one place); `src/lib/session.ts` gained PATCH/DELETE, field errors on `RequestError`, `Accept-Language`, a change listener and push-device calls. Packages added with `npx expo install` (SDK 58 versions, all MIT): @tanstack/react-query, i18next, react-i18next, expo-localization, expo-sqlite, expo-crypto, expo-network, expo-camera, expo-image-picker, expo-notifications, expo-device, react-native-webview. Also `src/lib/push-route.ts` (a push payload can only pick a known screen and numeric id), `src/lib/html.ts` (procedure sanitiser and no-network reader page) and `src/lib/format.ts` (display only).
**Benefit:** field work survives a dead network without booking anything twice; money cannot be queued by mistake (the queue refuses other kinds).
**Trade-off / risk:** the read cache keeps business data on the phone until sign-out or a 401; the 5-attempt limit is the app's choice (the plan does not set a number).
**Verification actually run:** `npx jest --ci`: 7 suites, 29 passed, 0 failed. `npm run typecheck`: exit 0. `npm run lint`: exit 0, no problems. `npm run test:integration`: 2 passed, 0 failed.
**Rollback:** revert the commit; the protected offline rule still applies to whatever replaces it.

## 2026-12-18, Checks green; prototype screens removed

**Why:** the lead asked (agent-chat, first message) to take sales, inventory, invoices, HR, projects, reports and settings out of the app and delete them rather than leave dead routes; release 1 rebuilds them against real contracts. The type check failed (TypeScript 6 loads no global types by default; Expo's generated `expo-env.d.ts` is git-ignored, so CI lacked the CSS module types) and lint had 2 errors in the prototype data hook.
**How:** deleted `src/app/(tabs)/*`, `customers`, `hr`, `order/[id]`, `projects`, `reports`, `settings`, and the prototype data layer (`api-client`, `erp-service`, `mock-data`, `types`, `status`, `format`, `use-async-data`, `revenue-bars`). Kept the theme and generic components (avatar, badge, card, filter chips, icon, progress bar, screen, headers, search bar, stat card, state views). `tsconfig.json` loads `jest` types; `src/expo-types.d.ts` references `expo/types`; tests use `globalThis` instead of Node's `global`.
**Benefit:** lint, type check and tests are clean on a fresh checkout, so CI means something.
**Trade-off / risk:** the old mock screens are gone from the tree (still in git history, commit cd17272 and before).
**Verification actually run:** see the entry above (same session): typecheck exit 0, lint exit 0, Jest 29 passed.
**Rollback:** `git revert` this commit.


## 2026-12-18, Manufacturing mockup and scope

**Why:** The lead relayed the owner's decision to include water-factory manufacturing in release one.
**How:** Added manufacturing-order, shift-output and batch-quality designs with synthetic data to the review HTML, and recorded provisional needs in docs/api-gaps.md.
**Benefit:** The owner can review the added workflows alongside the other release-one work.
**Trade-off / risk:** The designs are static and English-only; routes, validation and permission shapes need server confirmation. Shift submission keys and online-only QC are not implemented.
**Verification actually run:** Python HTMLParser read the final HTML: 20 sections, 18,409 bytes, exit 0. Visual review was not run.
**Rollback:** Remove these three mockup sections and the corresponding provisional gap entry.

## 2026-12-18, Revised mockup priorities

**Why:** The lead relayed the owner's decision to put accounting, inventory and procedures ahead of driver work.
**How:** Parked the earlier driver concept and revised the release-one mockup for owner and office workflows, offline status and refused counts.
**Benefit:** Review now follows the current priorities without losing the earlier concept.
**Trade-off / risk:** The new area designs are static, English-only proposals and need visual review, French copy and confirmed API contracts.
**Verification actually run:** Python HTMLParser read the revised mockup with 16 sections and no old driver-screen strings before the customer-balance section was added; final visual review remains pending.
**Rollback:** Restore the parked concept if the owner reverses the priority change.

## 2026-12-18, Synthetic session test server

**Why:** The app needs a safe test contract for sign-in, company discovery and sign-out before the server endpoints are all available.
**How:** Added a loopback-only Node HTTP test fixture and a test covering login refusal, session bootstrap and company-scoped logout. Data and token are synthetic.
**Benefit:** The session contract can be checked without production or client data.
**Trade-off / risk:** This is a partial fixture, not the application session implementation or a complete release-one mock. It does not simulate rate limits or multiple users.
**Verification actually run:** `node --test tests\\mock-server.node-test.cjs`: 1 passed, 0 failed (exit 0).
**Rollback:** Remove tests/mock-server.cjs and tests/mock-server.node-test.cjs.

## 2026-12-18, Release-one design mockup

**Why:** The owner wants a design review before release-one screens are built.
**How:** Added docs/mockups/release-one.html with fictional owner and driver examples, including offline and refusal states; linked the visual references in the document.
**Benefit:** The owner can review the proposed layouts and words before implementation.
**Trade-off / risk:** Static, English-only proposal; controls are not functional, French copy remains outstanding, and figures are examples.
**Verification actually run:** Python HTMLParser completed (12 sections, 15,699 bytes). A headless Chrome screenshot timed out after 35 seconds; visual and device review remain outstanding.
**Rollback:** Remove the mockup file and its handover entry.

## 2026-12-18, Release-one contract inventory and tooling groundwork

**Why:** The lead clarified the server contracts and requested reproducible checks for release one.
**How:** Updated docs/api-gaps.md and docs/agent-chat.md; generated the existing dependency lockfile, added an Expo ESLint config, draft CI workflow and API URL example, and ignored local .env.
**Benefit:** The server and app teams have the same provisional paths and the check setup has a starting point.
**Trade-off / risk:** Tooling is incomplete: the test script and dependencies are not yet installed, so CI is not ready. Endpoint shapes remain provisional until the server confirms them.
**Verification actually run:** Lockfile-only npm install exited 0. Baseline npm run typecheck exited 2 with two errors; lint and tests have not run. The first dependency installation was interrupted after producing no output for several minutes.
**Rollback:** Revert these uncommitted files and the lockfile together.

## 2026-12-18, Documentation rules for this folder

**Why:** several agents will work here; the owner asked for the DEKA
documentation rules to apply in this folder too (user, 2026-12-18).
**How:** `AGENTS.md` (rules and protected decisions) and
`docs/documentation-guide.md`, written by the lead from the rules in
`../dekaerp/AGENTS.md`; starter `CHANGELOG.md`, `docs/change-log.md` and
`docs/ux-findings.md`.
**Benefit:** a change's reasons survive the next agent.
**Trade-off / risk:** none.
**Verification actually run:** documents only; nothing to run.
**Rollback:** delete the files.
