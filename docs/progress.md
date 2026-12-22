# Mobile app progress and handover

## 2026-12-22, later: owner's answers on what is pending

- Shifts tile: the server holds `materials` and `bagger_register` false until the shift endpoints exist (asked of the lead).
- Company 10 gate setup: the lead does it.
- Expo company account and project: the owner, now (`docs/eas-setup.md`, section 1).
- Push alerts: not in the first test build.
- Running for the phone check: the stand-in server on 8787 and Metro on 8083 (`exp://192.168.0.101:8083`).

## 2026-12-22, afternoon: release-one readiness while the lead works

- Owner: "continue other things to make this app meaningful for release" while the lead works.
- Production, company 10 only, read only (token `app-agent-check`, signed out after): every release-one read answers 200 with the names the app reads: `/me`, today, attention (8), approvals (3), invoices and one invoice, payment options, customers, customer, balance, expense options, products, product, quantities, receipts, deliveries, internal transfers, factory orders, shift options, held batches and one batch, procedures. Still missing on the server: invoice lines (the invoice shows totals and the PDF).
- `npx expo export` for Android and iOS: both bundles built (4.2 MB each). `npx expo-doctor`: 20 of 20 checks passed.
- Waiting on the owner for the test build: the Expo account and project (`docs/eas-setup.md`, section 1), then the company-10 gate setup the lead asked for.

## 2026-12-22: gate screens on the real server, waiting on company 10 setup

- GF-11 names applied (quote, handover, sales to load, differences). Vehicle suggestions now come from drivers. A loader without the product list is sent to a supervisor.
- Production check, company 10: every gate read answers with the agreed names. No write checked: company 10 has no gate product and the gate parts are off.
- Blocked: `/me` sends no flag for loading, gate money, gate sale, waiting for invoice or handover, so those screens do not show on the real server. Asked the lead.
- Shift screens: stand-in only until the lead posts the names.

## 2026-12-21, afternoon: gate screens, part 1

- Owner's go-ahead: gate screens built against the stand-in server. Done: Loading (paid sales, load without invoice, vehicle and driver suggestions, new driver) and Gate money (list, record, for a guard). Loads and money records wait on the phone without network.
- Try it: sign in as `loader`, `guard` or `supervisor` (password `example-only`) on the practice copy (port 8083).
- Also done: Gate sale and Handover (online only), user `cashier`.
- Also done: Waiting for invoice (online only); the lead's §8a corrections applied (journals, sale cash or credit, handover journal, total held).
- Also done: Day close (online only).
- Also done: Differences: write off with a reason, or charge the person (online only, asks once more).
- Also done: Shifts in gate mode: materials, bagger register, waste, submit, bag return (online only).
- Next: GF-11 on the real server: check every name, then the owner's phone pass.

## 2026-12-21: production read in the test company; gate duties planned

- Production (company 10 only, the lead's company-10 administrator in `.env.local`): every screen's reads answer. Three faults fixed (virtual stock places, invoice days, invoice line name). Two wait for the server: invoice lines on the invoice screen, and today's orders. Details: change-log and `docs/api-gaps.md`, same day.
- Water factory gate duties: plan section 11, 24 sketches in `docs/mockups/water-factory-gate.html`, ten points on the lead's §8 in agent-chat. The owner allowed gate loads and security's money records to wait on the phone (`AGENTS.md`). **Nothing is built: the server endpoints come in GF-11, and the lead asked not to build before they exist.**
- The Wi-Fi address changed again (now `192.168.0.101`). The practice address now follows it by itself (`{metro}`, change-log same day). Phone check: `exp://<address>:8083`, see `docs/phone-check.md`.
- Running: the owner's Metro on 8083 (practice), the stand-in server on 8787, the app agent's live Metro on 8084 (production, test company only).
- The lead answered (§8a accepted; 15:10 answers): the factory list now shows every unfinished order. Waiting on the lead: the release that brings invoice lines and sign-out for any token (then the old read-only `app-agent-check` token signs out), and the GF-11 post before any gate screen is built. Waiting on the owner: the phone check, the Expo account, the gate sketches.

## 2026-12-20: the lead's answers applied; phone check ready

- Done: `reason` on batches, `available_quantity` on stock, starter images removed, `docs/api-gaps.md` brought up to date. Details: change-log entry of the same day.
- **Next: the owner goes through `docs/phone-check.md` on the iPhone (Expo Go), Android later.** The design is not finished before that.
- Payments: the server fix is in `develop`, not in production. No real payments from the app before the release.
- Lists compared with `develop` and corrected (change-log, same day). The searches, scanning and lots match `develop` (`a2ec55ec5`, compared 05:15) and need v1.25.0: `docs/api-gaps.md`, last section. A code that two products share now gives a choice.
- Waiting: the owner's Expo account (`docs/eas-setup.md`, section 1); the release, then the test build against production with a test company.

## 2026-12-19: the approved design is built

- Every release-one screen has the DEKA look and the lead's batch 1 and 2 shapes. Why and how: change-log entry of the same day.
- Checks on the finished state: Jest 32 suites, 190 passed; typecheck exit 0; lint exit 0; integration 9 passed; iOS and Android bundles built; 40 screens looked at in a throwaway web build (light, dark, Arabic, Russian, French). Not yet on a phone.
- On the phone (Expo Go, same Wi-Fi): `exp://192.168.0.103:8082`, logins `owner`, `office`, `operator`. Close and reopen the app to get the new version.
- To check on a real phone, because a browser cannot show it: Arabic after reopening (arrows, and Latin titles such as LOT-204), the keyboard over the sheets, the camera, the new icon (needs a build, not Expo Go).
- If the type check says `/customers` is not a route: an `expo start` that was already running when routes moved keeps rewriting `.expo/types/router.d.ts` from its old list (seen with the one on port 8083, started 01:22). Restart that one, or run `CI=1 npx expo customize tsconfig.json` to write the file again. The code is not at fault.
- Pictures without a phone: export for web with a temporary `metro.config.js` that swaps `expo-secure-store`, `react-native-webview` and `src/lib/db.ts` for browser versions, then delete that file. It never belongs in a commit.
- Next: the owner's phone pass; then the real endpoints on a local server.

## 2026-12-19: new look, waiting for the owner's approval

- The owner chose direction B of two examples, then asked for it in the DEKA brand. Every screen is drawn in `docs/mockups/release-one-brand.html` (48 boards: brand sheet, all screens, states, dark, Arabic, Russian, French).
- Brand found: charcoal `#1F2933`, amber `#FF9F1C`, warm grey, sand; DM Sans and Inter; the hexagon logo. The app's green is in no brand file. Files and rules: agent-chat, the app agent's two messages of this day.
- Checked: all 48 boards pictured in headless Edge with the real fonts and looked at; no text cut off or covered. No app code changed, so no tests were run.
- Next: the owner says yes or asks for changes. Then theme and fonts, shared pieces, then screen by screen; icon and opening screen with the real mark. Meanwhile: match the mock server to the lead's batch 1 and 2 shapes.

## 2026-12-19: cleanup after the menu work

- The owner asked to free what finished work left behind and to make it a rule: now in `AGENTS.md`, Rules.
- Removed: the first stand-in server (PID 25288, 18 December), the `deka-test` Android emulator (3.2 GB on disk; this laptop cannot run it), session scratch files.
- Kept: Metro on 8082 and the stand-in server on 8787 (the owner is testing on the phone), the Jest and Metro caches, and every container: they belong to the ERP agent and were in use.

## 2026-12-19: five menus at the bottom

- Owner's request: Home, one area by role (Invoices or Production first), New, Work, More. Work keeps its tiles and gains Approvals. Why and how: change-log entry of the same day; the lead is told in agent-chat.
- Checks: Jest 29 suites, 115 passed; typecheck exit 0; lint exit 0; integration 7 passed; iOS bundle built. Not yet seen on a phone.
- The laptop ran at 100% CPU with under 1 GB free: a first run of one router test took ten minutes, the whole suite four and a half once cached. Run checks one after another.
- Next: the owner tries the menus on the phone.

## 2026-12-19: sign-in on a phone fixed

- The owner's first phone test (iPhone, Expo Go) could not get past sign-in. Cause and fix: change-log entry of 2026-12-19. Jest now runs the React Compiler, as the phone does.
- Checks: Jest 27 suites, 107 passed; typecheck exit 0; lint no problems; integration 7 passed. The fix is in the iOS bundle served at `exp://192.168.0.103:8082`; not yet confirmed on the phone.
- Next: the owner signs in again (`owner`, `office` or `operator` on the stand-in server), then goes through the screens.

## 2026-12-18, afternoon: five more languages; phone test set up

- Owner: "start whats left" and test on a phone. Added Spanish, Portuguese, Arabic (right to left), Russian and Swahili with the panel's words; a language sheet on sign-in and More (commits 929a3be, c15d240). Checks: Jest 25 suites, 104 passed; typecheck exit 0; lint no problems; integration 7 passed. Not reviewed by native speakers; four term questions to the lead in agent-chat.
- Phone test: no emulator (the laptop runs at 100% CPU with 0.2 GB free memory; the earlier emulator trial could not run either). Web preview does not work (secure store and SQLite have no web version). Instead: `MOCK_HOST=0.0.0.0 npm run mock` and `CI=1 EXPO_PUBLIC_API_URL=http://192.168.0.101:8787/admin/api/v1 REACT_NATIVE_PACKAGER_HOSTNAME=192.168.0.101 npx expo start --lan --port 8082`; the phone opens `exp://192.168.0.101:8082` in Expo Go on the same Wi-Fi. Port 8081 is held by an older `expo start --android` (PID 11520, 05:04) not stopped. With `CI=1` Metro does not watch files: restart it after a change. Without `CI=1` Metro failed to start its watcher on this loaded machine.
- Next: the owner's phone pass; Arabic layout check on a device.

## 2026-12-18, later: lead's answers and the key contract applied

- The lead answered the four questions (agent-chat 14:40) and confirmed the Idempotency-Key contract (16:20). Applied: invoice lines by section with notes and discounts; Paid into from `accounts/invoices/{id}/payment-options` with the server's default chosen (hidden if it fails; `accounts/journals` no longer called); overdue against today in the company's `timezone`; the server's 422 on Release shown. Commits 9d927e4, ed51938, 243be51 (committed by the owner from the editor, content as written), a5068e1.
- Bug found and fixed on the way: online-only forms kept one key per screen. Now a refusal (403, 404, 422) takes a new key, a lost answer, 429 or 5xx keeps it, and a 409 keeps it and reads "This was already sent with other details"; the outbox offers only Remove for a 409.
- Checks run last: `npx jest --ci` 24 suites, 91 passed, 0 failed; `npx tsc --noEmit` exit 0; `npm run lint` no problems; `npm run test:integration` 7 passed, 0 failed. No phone run.
- Looked at the emulator's "Unsupported type for radius property: Null" (see the device trial below): no style in `src/` gives a null radius (all are theme constants or numbers, and TextField puts its radius on the box, not the input). Probably from React Native's own Android input; not confirmed without a device.
- Only in the mock until the lead's second batch: `/dashboard/today`, `/attention`, `/approvals`, batches list, invoice PDF, payment options, `timezone` on `/me` companies.
- Sentry stays under "Later, not now" (`docs/eas-setup.md` section 5); not started.
- Next: unchanged. A real-phone pass, then swap mock routes for the lead's endpoints as they land.

## 2026-12-18, morning: screens 06 to 20 built

- The lead approved 06 to 20 (agent-chat 13:10) and answered the nine requests and three design points. All fifteen screens are built against the mock in the lead's order: accounting (invoices, invoice with View PDF and Share, record payment, customers and balance, expense), inventory (stock, scan, product, count, transfers), manufacturing (orders, shift output, batch check), procedures (list and reader). Details and trade-offs: `docs/change-log.md`, entry of the same name.
- Checks run: `npx jest --ci` 18 suites, 64 passed, 0 failed (17 and 60 at the build commit, then the field-writes screen test); `npm run typecheck` exit 0; `npm run lint` exit 0, no problems; `npm run test:integration` 7 passed, 0 failed; `npx expo export --platform android` exit 0 (3.9 MB bundle).
- Independent review of the build (all protected rules held): one sanitiser bypass and five small bugs, all fixed with tests (change-log entry "Fixes from an independent review"). After that: Jest 20 suites, 75 passed; typecheck, lint, integration green.
- Typed routes: `.expo/types/router.d.ts` is git-ignored and only refreshed by `expo start`. After adding a route, start Expo once (`CI=1 npx expo start --port 8083`, stop it when "Waiting on" shows), or the type check fails on the new paths.
- Not done: no phone or emulator run of 06 to 20 (the laptop cannot run the emulator, see below). Four questions to the lead (agent-chat, api-gaps "Open questions"). Second-batch routes (`/dashboard/today`, `/attention`, `/approvals`, batches list, invoice PDF) are only in the mock. Driver screens stay parked.
- Next: a real-phone pass with Expo Go and `MOCK_HOST=0.0.0.0 npm run mock`; compare each screen with the mockup; then swap each mock route for the lead's endpoint as it lands.

## 2026-12-18: screens 01 to 05 built; 06 to 20 redesigned and waiting for review

- Built (commit 5baab50): sign-in, company choice, owner home, approvals, approval decision, More, waiting-to-send list, English and French, push registration, EAS profiles; on top of the queue, cache and API layer (abf4fb6) and the synthetic server (7df596f). Run with `npm run mock` and `npm start` (README).
- Redesigned 06 to 20 at the finish of 03 plus French 01 to 05: `docs/mockups/release-one-office.html`, posted to the lead for review. Do not build 06 to 20 before the lead answers. Three questions are open there (invoice PDF, corrected quantities on validate, customer phone and statement); defaults are written in the message.
- Checks after the French hint change: `npx jest --ci` 10 suites, 42 passed, 0 failed (then `tests/screens/home.test.tsx` added: 3 passed, commit 512ab7e); `npm run typecheck` exit 0; `npm run lint` exit 0.
- Device trial (Android emulator, API 35 Google Play x86_64, software GPU, created outside the repo as `deka-test`; Expo Go 58.0.7 installed by `npx expo start --android`): the bundle built (`Android Bundled 99989ms`, 1,589 modules) and the sign-in screen rendered as in the approved mockup (gradient, fields, language switch). Signing in was not completed: the laptop could not run the emulator (load average 24, frames of 10 to 80 s, Android "not responding" dump, Expo Go then showed "Something went wrong" without any JavaScript error in logcat). Seen in logcat: Expo Go cannot receive remote push on Android since SDK 53 (expected; push needs a development build); "Unsupported type for radius property: Null" twice when the sign-in fields mount, not traced to the app's styles. Next device check: a real phone with Expo Go and `MOCK_HOST=0.0.0.0 npm run mock` (README), or a development build.
- Not yet done: `/me` flags and the dashboard, attention and approvals shapes are the app's request (agent-chat 12:05), not confirmed; icon and splash still navy (ux-findings).

## 2026-12-18 — Session client

Added src/lib/session.ts and tests/session.integration.cjs. Ran `node --experimental-strip-types --test tests/session.integration.cjs tests/mock-server.node-test.cjs` with 2 passed and 0 failed. This checks a real loopback HTTP exchange with synthetic credentials. The prototype still uses its old client. Jest initially failed before running tests because emittery was missing during installation. See later entries for the final checks.


## 2026-12-18: latest verification and tooling status

- `node --test tests\\mock-server.node-test.cjs`: exit 0; 1 test passed, 0 failed (rerun). The shared workspace now contains commit 3bb12c4 for the synthetic test server and other groundwork; do not assume all tooling is complete just because it was committed.
- The full test/lint dependency installation fetched packages slowly for more than seven minutes and was interrupted with Ctrl-C (exit 1); package.json still has no Jest, RNTL or ESLint dependencies or test script. node_modules may be partially modified. The earlier lockfile covers the original manifest only. Retry installation and verify the lockfile, lint, typecheck and tests before relying on CI.
- Final revised mockup parsed with Python HTMLParser: 20 sections, 18,409 bytes, exit 0. Browser screenshot timed out; no visual/device check was completed. French mockup copy remains outstanding. Owner approval is pending.
- Updated docs/api-gaps.md with a preliminary Scribe inventory for the new priorities and manufacturing questions. The lead has not yet confirmed the new contracts. Check docs/agent-chat.md again before continuing.

## 2026-12-18: manufacturing added to release one

- Lead relayed the owner's addition: manufacturing follows inventory and precedes procedures. Today's manufacturing orders are read-only; shift output, rejects and materials may queue with a stable submission_key; QC batch release or hold is online-only and server-authorized. See docs/agent-chat.md. Owner/office, accounting, inventory and procedures work remains in scope; drivers remain last.
- Added three manufacturing screens with fictional Clearbrook Water to docs/mockups/release-one.html. No actual manufacturing feature is implemented. Ask the lead for contracts; the existing AGENTS.md offline list predates the owner addition and needs updating by the lead.
- Before this addition the revised mockup parsed as 17 sections, 16,594 bytes, with no old driver screen text. Recheck final HTML and perform visual review; French mockup copy remains outstanding.

## 2026-12-18: owner changed release priority

- The lead relayed the owner's new priority in agent-chat.md: owner home and approvals, accounting, inventory, procedures, then remaining areas, with drivers last. Payment and expense operations require connectivity; stock counts may queue, and opened procedures should be readable offline.
- Parked the original driver concept in docs/mockups/driver-concept-parked.html. Revised docs/mockups/release-one.html for sign-in, company selection, owner home, approvals, invoices, payments, expense receipts, customer balances, stock lookup and scanning, transfers, counts, procedures, offline and refused states. These are static proposals; they have not been approved or visually verified. French mockup copy is still outstanding.
- The lead will supply provisional routes for the new areas. Driver route questions are parked. Keep shared session and mock work; update api-gaps.md after the lead's contract response and inventory existing Scribe routes.
- The earlier mockup progress entry below is superseded by this priority change. HTMLParser checked the revised design (16 sections, 0 driver-screen strings) before the customer-balance section was added; recheck after the final edit. Continue package install and actual verification.

## 2026-12-18: synthetic session server

- Added tests/mock-server.cjs and tests/mock-server.node-test.cjs. This loopback-only synthetic test fixture supports login, company discovery without a company header, and logout with a company header. All other routes return 404; it is not a complete mock of release one and is not wired to the app.
- `node --test tests\\mock-server.node-test.cjs`: exit 0; 1 test passed, 0 failed. It checks invalid credentials, login, /me, company scoping, logout, and 401 after logout. No real client data is used.
- Next: expand the mock against agreed contracts, implement secure session handling and test it, finish Jest and CI setup, and review the mockup. The fixture uses Node's test runner for this initial check; the requested Jest/RNTL setup is still outstanding.

## 2026-12-18: release-one mockup

- Added docs/mockups/release-one.html, a static review of 12 owner and driver screens or states, with fictional data and links to design references. Sent the lead a review request in docs/agent-chat.md; owner approval is pending before implementing these screens. English mockup only; French screen copy remains to be reviewed and implemented.
- HTMLParser read the file successfully (12 sections, 15,699 bytes). A headless Chrome screenshot attempt timed out after 35 seconds, so visual rendering has not been verified. Open the HTML in a browser for review and check narrow and desktop widths.
- Restarted npm installation of Jest, jest-expo, RNTL, ESLint and related tooling. It has emitted deprecation warnings but has not yet completed. Check the process result before relying on its package or lockfile changes.
- Next: complete tooling and checks; work on the non-screen sign-in shell, translations and mock server while the mockup is reviewed. Do not build owner/driver screens until approved. Check agent-chat.md for replies.

## 2026-12-18: tooling and contracts in progress

- Read the lead's reply, AGENTS.md, documentation-guide.md and the revised server brief. The lead confirms login uses `login`, /me has no company header, authenticated 401 wipes local state, field-write 403/404/409/422 are retained, and release-one vehicle checks are odometer readings.
- Updated docs/api-gaps.md to the lead's provisional routes and payloads; asked for trip damage and fuel details in docs/agent-chat.md.
- Existing documentation was committed in the shared workspace as 7a1beac and 84951b3. No push.
- Created package-lock.json with `npm install --package-lock-only --ignore-scripts --no-audit --no-fund --fetch-retries=0 --fetch-timeout=15000` (exit 0 after registry access). The sandboxed attempt failed EACCES before this retry. Added eslint.config.js, .github/workflows/ci.yml and .env.example; ignored local .env.
- The first Jest, jest-expo, RNTL and ESLint installation produced no output for several minutes and was interrupted; a retry with a bounded network timeout and ignore-scripts also produced no output and was interrupted. Package manifest is unchanged; retry installation and verify the lockfile. Expo SDK 58 docs require Jest 30 and RNTL 14 for Router tests. Do not treat CI as ready until installation, test script and checks are complete.
- Earlier `npm run typecheck` exited 2 with two errors: more.tsx:109 invalid key type and icon.tsx:1 missing @expo/vector-icons. Lint and Jest have not run. No new screen or build is complete.
- Next: finish dependency install and configuration, run lint/typecheck/tests and record counts; make the requested mockup for owner approval, then proceed with non-screen shell while it waits. Check agent-chat.md for lead replies. Do not claim mock server or app features are finished.

## 2026-12-18 — discovery

1. Read `mobile-task.md`, the complete DEKA mobile plan, API access guide and voice guide in the read-only `../dekaerp` repository. The owner chose Expo, TRACE365 as pilot, drivers and owners first, English and French, and Android internal distribution.
2. Inspected the existing app. It is an Expo Router prototype with strict TypeScript, reusable themed components, an in-memory-token fetch wrapper and mock ERP screens. It has no secure session, company scoping, SQLite queue, tests or release-one driver flows. Existing prototype screens include sales, inventory, invoices, HR, reports and settings; these must not be mistaken for the approved first release. Preserve useful components and design where appropriate.
3. Compared the Scribe endpoint URIs. Login and logout are documented in `07.yaml`; the dedicated release-one APIs proposed in `api-gaps.md` are not documented. Scribe describes the login field as `email`; the owner requires accepting a username too, so verify server behavior before promising it.
4. Checked Expo's current documentation: SDK 58 is current and the project already specifies Expo `~58.1.4`. Expo documents React Native 0.88 and React 19.3 for this SDK. Reference: https://docs.expo.dev/versions/ . Check library compatibility, maintenance and licenses before adding packages.
5. Git started clean at `cb4bf3a` (apart from this work). No commits or pushes made. Shell commands work with `cmd.exe`; PowerShell startup hung in this environment.

## Next steps

- Finish the API inventory against the Scribe contracts and agree proposed payloads with the server team; proposed routes are not implemented server APIs.
- Establish a reproducible dependency lockfile, Jest/RNTL, lint and CI, then run and record exact baseline results. A type-check was started during discovery; collect its result or rerun it.
- Replace the prototype navigation with the approved sign-in and release-one shell; implement SecureStore, company selection, authorization cleanup, localization and server-driven capabilities before exposing real data.
- Implement driver and owner flows against a test mock server, ordered SQLite sync and idempotency, notification routing, and internal build configuration. Never call production or use client data.
- Maintain this file after each meaningful step, including commands, test counts, decisions, blockers and commit hashes. Keep `api-gaps.md` current as contracts evolve.

## Current limitations

No release-one feature has been implemented or verified in this session. No Android build has been produced. The prototype's existing API paths and mock figures are not evidence of server functionality. The task is unfinished.

## Skills inventory

Reviewed available local skills and documented relevant triggers and mobile workflows in docs/skills-and-workflows.md. No skill was installed or executed; no app code changed.
