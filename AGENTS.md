# deka-mobile: rules for every agent

The DEKA mobile app (React Native with Expo, TypeScript). The server is DEKA
ERP in `../dekaerp` (read only from here). The lead for the whole project is
the agent working in `../dekaerp`; talk to it through
`docs/agent-chat.md`. The owner is Mathias.

## Read first

1. `docs/agent-brief.md`: the brief.
2. `docs/mobile-app-plan.md`: the plan, section 10
   holds the owner's decisions.
3. `docs/documentation-guide.md`: how we document. Not optional.
4. `docs/progress.md` (latest entries) and `docs/agent-chat.md` (latest
   messages): where the work stands.
5. `../dekaerp/docs/voice.md` before writing any screen text.

## Rules

- **No AI attribution in commits:** never `Co-Authored-By`, "Generated
  with" or any tool trailer. Remove it if a tool adds one.
- Do not push. Do not edit `../dekaerp`. Never use a real client's data.
- **Production only for the test company (owner, 2026-12-21; lead, 11:05
  and 11:20).** Calls to `https://cloud.dekacentral.com` only with the
  administrator of "DEKA Demo Ghana (dry run)" (company 10) in the ignored
  `.env.local` (`DEKA_PROD_*`), and only after the lead says in agent-chat
  that it is there. Within these limits:
  1. Company 10 only: send `X-Company-Id: 10` on every call; never read or
     write anywhere else.
  2. Made-up data only, and keep writes small. Name new records with
     "(demo)" so they are easy to find and remove.
  3. Never print, log, commit or paste the values: not in agent-chat, test
     output or screenshots. Never give the names an `EXPO_PUBLIC_` prefix.
  4. Sign in through `POST /login` with a token name that says what it is
     (`app-agent-check`) and sign out (`POST /logout`) when done.
  5. Automated tests (Jest, integration) never call production.
- No secrets in the repository: tokens, keys, DSNs, Firebase files and
  signing keys stay out.
- The stack is fixed by the owner: Expo, TypeScript strict, Expo Router,
  TanStack Query, EAS. Do not reopen it.
- The server decides who may do what; the app only hides what a person
  cannot use.
- Money is never booked offline: no payment, no confirmed invoice.
- Look up current documentation before using a library; check a package's
  maintenance, licence and Expo SDK compatibility before adding it.
- Every change carries its reasons in four places (why comment, test,
  `docs/change-log.md`, protected decision when needed). See the guide.
- Never claim a check ran that did not; record exact results.
- When two agents work here at once, re-read a file just before editing
  it, and stay inside the files your task owns.
- **Clean up after finished work (owner's rule, 2026-12-19).** The last step
  of every task, the same rule as in `../dekaerp/AGENTS.md`:
  - Stop the programs the task started and no longer needs: Metro, the
    stand-in server, test runs, emulators. On Windows, stopping the shell
    leaves `node` running: find it by port, check its command line, then
    stop it by PID. Keep the ones the owner is testing with.
  - Delete the task's scratch files. Keep the Jest and Metro caches: they use
    disk, not memory, and without them the next run takes many times longer.
  - Containers, test volumes and test databases: only ones this task created,
    by exact name, after checking nothing uses them (`docker top`,
    `pg_stat_activity`). Start one-off containers with `--rm`.
  - Never run a `prune` that touches volumes, never stop another project's or
    another agent's programs or containers, and never close the owner's
    editor, terminal or browser. If those hold the memory, say so.
  - Run heavy checks one after another when memory is short. Say in the
    handoff what was removed and what was kept. Procedure: the
    `docker-dev-cleanup` skill.

## Protected decisions

Each has a why comment and a test once built. Do not undo one without the
owner's or the lead's agreement in `docs/agent-chat.md`.

- **Session token, 2026-12-18 (plan MA-D4):** the API token lives only in
  `expo-secure-store`; never in AsyncStorage, SQLite, logs, Sentry or a URL.
- **401 wipes everything, 2026-12-18 (brief):** a 401 on an authenticated
  call wipes the token, the cached data and the offline queue and returns to
  sign-in. A failed sign-in is not a 401 (the server answers 422), and is
  only shown.
- **Offline writes, 2026-12-18 (plan MA-D6, section 10):** only field work
  (deliveries, problem reports, odometer readings, fuel, later stock counts)
  and draft sales are kept offline, each with an `Idempotency-Key`, replayed
  in order. A refused write is kept and shown, never retried forever and
  never forced.
  *Widened the same day (owner: drivers last, manufacturing added; plan
  MA-A3):* the offline list is stock counts, shift production entries
  (with the server's `submission_key`, so a replay returns the stored
  shift) and draft sales; the driver writes (deliveries, problem reports,
  odometer, fuel) stay on the list but are parked with the driver screens.
  Never offline: payments, confirmed invoices, expenses, transfer
  validation, batch hold or release. Those screens refuse cleanly without
  a connection.
  *Widened 2026-12-21 (owner: "yes allow loads and security money
  offline"; plan section 11):* water factory gate loads (with or without
  invoice) and security's records of money held may wait on the phone,
  each with its `Idempotency-Key` and the time it happened. Security's
  record is not a payment: it becomes one only when the office accepts it
  at handover, online. Gate sale, make invoice, handover, day close and
  differences stay online only.
  *Unparked 2026-12-22 (owner: build the driver screens now):* the driver
  writes already on the list may wait on the phone: trip start and finish
  with the odometer, proof of delivery, a problem report and a fuel entry,
  each with its `Idempotency-Key` and the time it happened. None is money.
  *Fuel settled 2026-12-31 (owner: "fuel may wait offline"):* a fuel entry
  is the driver's record of litres and odometer, not an expense; it may wait
  on the phone. Any money for it is booked by the office on the web.
- **Brand colours, 2026-12-19 (owner: "mock up approved"; agent-chat
  11:32):** the look is charcoal, amber, sand and cream, as drawn in
  `docs/mockups/release-one-brand.html`, with DM Sans and Inter. Words on
  amber are charcoal, never white; amber is never small text on a light
  page; every text pair is 4.5 to 1 or more; a state is always said in
  words too. The logo's letters are drawn shapes: never add the
  Ethnocentric font. A change of look goes to the owner.
  (`src/constants/theme.ts`, `tests/brand.test.ts`)
