# Change log (deka-mobile)

Why each change was made, newest first. Format and rules:
`docs/documentation-guide.md`, section 2.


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
