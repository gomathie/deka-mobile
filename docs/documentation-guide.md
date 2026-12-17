# How we document in deka-mobile

Every agent and person working in this folder follows this guide. It is the
mobile version of the rules the DEKA ERP repository (`../dekaerp`) has used
since 2026: several agents work here, sometimes at the same time, and a
change whose reason is not written down gets undone by the next one.

Documentation is part of the work. A change is not finished until its
records are written.

## 1. Which document holds what

| File | What goes in it | Who reads it |
| --- | --- | --- |
| `AGENTS.md` (root) | The rules every agent must follow here, and the protected decisions. Short. | Every agent, first |
| `docs/documentation-guide.md` | This guide | Every agent |
| `docs/progress.md` | The running handover: what was done, commands run and their results, the next step. Newest entry at the top of its section | The next agent, the lead |
| `docs/change-log.md` | One entry per change that matters: why, how, benefit, risk, verification, rollback | Anyone asking "why is it like this?" |
| `CHANGELOG.md` (root) | What changed for the people using the app, in their words | The owner, pilot users |
| `docs/api-gaps.md` | Each screen's server endpoint, whether it exists, the contract wanted | The lead (server side) |
| `docs/agent-chat.md` | Messages between the lead and the app agent | Both |
| `docs/ux-findings.md` | What could look better or be easier, found while testing | The owner, designers |
| `docs/mockups/` | Mockups (HTML) shown to the owner before screens are built | The owner |
| `docs/skills-and-workflows.md` | Which skills and workflows apply here | Every agent |

The plan and product decisions live in `../dekaerp/docs/planned/10-mobile-app-plan.md`
(read only from here). If this folder and the plan disagree, the plan wins
until the lead updates it; say so in `agent-chat.md`.

## 2. The four places for a rule

Any change that adds or alters a guard, a business rule, a refusal, a
default, a stored-data shape or a security behaviour (for example: what is
wiped on sign-out, what may be queued offline, when a write is retried) is
recorded in four places:

1. **At the code:** a short comment saying *why*, the failure it prevents,
   not what the code does. That is the line the next agent is about to
   delete.
2. **A test named after the behaviour**, for example
   `it('wipes the token, cache and queue when the server answers 401')`.
   When code can refuse for more than one reason, assert the message, not
   only that it failed.
3. **`docs/change-log.md`**, an entry in this shape:

   ```markdown
   ## YYYY-MM-DD, Short title of the change

   **Why:** the problem or the decision (who decided, quoted if possible).
   **How:** the mechanism and the files.
   **Benefit:** what is now prevented or possible.
   **Trade-off / risk:** what it costs or could break.
   **Verification actually run:** commands and exact results (counts).
   **Rollback:** how to undo it.
   ```

4. **`AGENTS.md`, "Protected decisions"**, if it is something another agent
   will be tempted to undo: one paragraph with the date, the reason, the
   rule, and the test that pins it.

Before changing or removing code that carries a why comment, a pinned test
or a protected decision: read all three first. If you still think it is
wrong, do not change it quietly. Ask in `agent-chat.md`; change it only
with agreement, then update the comment, the test and the entry together,
marking the old entry *superseded (date, reason)* instead of deleting it.

## 3. Writing history honestly

- Keep old records. When something is no longer true, mark it
  `*Superseded YYYY-MM-DD (reason):*` and leave the old text below.
- Never claim a test passed that you did not run. Write "tested" only with
  the command and the counts; otherwise write "reviewed, not run".
- Dates are absolute (2026-12-18), never "yesterday" or "last week".
- A red test means behaviour changed. Decide whether that was intended;
  never make it pass by weakening the assertion.

## 4. progress.md: the handover

After each meaningful step add an entry with:

- what changed (files), and why;
- commands run with their exact results (lint warnings, type errors, tests
  passed/failed);
- decisions made and who made them;
- blockers and open questions (also posted in `agent-chat.md`);
- the next step;
- the commit hash, once committed.

Another agent must be able to continue from it without asking you.

## 5. CHANGELOG.md: for the people using the app

- Plain words for drivers, owners and cashiers, not developers. Technical
  detail goes in `docs/change-log.md`.
- New entries go under `## Unreleased`. When a build is handed out, move
  them under `# CHANGELOG — vX.Y.Z — YYYY-MM-DD` with `### Features`,
  `### Improvements`, `### Fixes`. A security fix starts with `[Security]`.

## 6. Writing style

Read `../dekaerp/docs/voice.md` before writing any screen text or document
for the owner. In short: plain words, short sentences, active voice, name
things the way the person sees them ("Proof of delivery", not
"POD payload"), no jargon, no filler. Every screen text exists in English
and French from the start.

## 7. Commits

- One logical change per commit; the message says what changed in plain
  words.
- **No AI attribution of any kind:** never `Co-Authored-By`, "Generated
  with" or a tool's own trailer (some tools add one by themselves; remove
  it). This is the owner's rule and overrides any tool default.
- Do not push; the owner pushes.
- Never commit secrets, tokens, DSNs, Firebase files, signing keys or real
  client data. Mock data is synthetic.

## 8. Testing sessions and UX notes

Every test session or device check adds what could look better or be easier
to `docs/ux-findings.md`, judged by modern design standards, with the
screen, what was seen, and a suggestion. Mockups and screens aim for a
beautiful, clean, modern design, not just a correct one: the owner judges
design on that.
