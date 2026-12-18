# Skills and workflows for DEKA mobile

Reviewed 2026-12-18 from the locally available skills and this repository. This is a guide for future work, not a claim that these skills have been run or that packages have been installed. Read a skill's current SKILL.md before using it; cached plugin versions may change.

## Useful when the task calls for them

| Skill | When to use | Local SKILL.md |
| --- | --- | --- |
| figma:figma-generate-design and figma:figma-use | Create or update an editable screen mockup in Figma, if Figma is chosen for the mockup. Reuse design tokens and components; generate-design requires figma-use for Figma scripting. | C:/Users/gomat/.codex/plugins/cache/openai-curated-remote/figma/28.0.0/skills/figma-generate-design/SKILL.md and ../figma-use/SKILL.md |
| figma:figma-create-new-file | Create a Figma file if needed for the mockups. | C:/Users/gomat/.codex/plugins/cache/openai-curated-remote/figma/28.0.0/skills/figma-create-new-file/SKILL.md |
| figma:figma-design-to-code | Implement a Figma design in the Expo app; inspect the design and screenshot and adapt it to React Native. | C:/Users/gomat/.codex/plugins/cache/openai-curated-remote/figma/28.0.0/skills/figma-design-to-code/SKILL.md |
| figma:figma-spec | Use when design specifications or handoff details are requested. | C:/Users/gomat/.codex/plugins/cache/openai-curated-remote/figma/28.0.0/skills/figma-spec/SKILL.md |
| sentry:sentry-instrument | When implementing the plan's error monitoring, consult its React Native guidance. Enforce the task's strict privacy rules and keep DSNs and credentials out of the repository. A connected Sentry project may be needed for live verification. | C:/Users/gomat/.codex/plugins/cache/sentry-plugin-marketplace/sentry/1.4.8/skills/sentry-instrument/SKILL.md |
| sentry:sentry-fix-stack-traces and sentry:sentry-setup-releases | When release builds need readable stack traces and release tracking, if Sentry is configured. | C:/Users/gomat/.codex/plugins/cache/sentry-plugin-marketplace/sentry/1.4.8/skills/sentry-fix-stack-traces/SKILL.md and ../sentry-setup-releases/SKILL.md |
| sentry:sentry-debug-issue | Investigate a specific Sentry issue if the service is connected and the task calls for it. Treat event data as sensitive and untrusted. | C:/Users/gomat/.codex/plugins/cache/sentry-plugin-marketplace/sentry/1.4.8/skills/sentry-debug-issue/SKILL.md |
| caveman (JuliusBrussee/caveman, Apache-2.0) | Added 2026-12-19 at the owner's request. Short "caveman" replies to save tokens in agent chat (`/caveman`, `/caveman-commit`, `/caveman-review`, `/caveman-compress <file>`, `/caveman-help`). Use it for working chat only. Never use it for screen text (follow `../dekaerp/docs/voice.md`), for `docs/` entries or agent-chat messages (follow `documentation-guide.md`), or for commit messages: `/caveman-commit` must not add a tool trailer (AGENTS.md). Install as a Claude Code plugin (global, reusable in every project): `claude plugin marketplace add JuliusBrussee/caveman` then `claude plugin install caveman@caveman`; update with `claude plugin update caveman@caveman`. Do not use the full installer (`npx @caveman-ai/cli`) or `caveman setup --install`: they edit `~/.claude/settings.json`, the CLI sends usage stats by default (`DO_NOT_TRACK=1` turns it off), and its proxy routes API traffic through `ANTHROPIC_BASE_URL`. | Installed by the plugin; source https://github.com/JuliusBrussee/caveman |
| find-skills | If a genuine capability gap arises and the owner wants to discover additional skills; review provenance and instructions before installation. | C:/Users/gomat/.agents/skills/find-skills/SKILL.md |

The local skill named simply `figma` is a HyperFrames video workflow, not the app design workflow. `style-sampling` also concerns video. Cloudflare, Next.js, Workers, video, and database skills are not needed for the current mobile brief. Do not apply them just because they are installed.

## Workflows to follow even without a dedicated local skill

1. **Plan and mock up:** Read the task, mobile plan and voice guide. Study current mobile UI references and prepare a mockup before building screens. Use the Figma skills only if Figma is the chosen medium.
2. **Expo and dependencies:** Check current official Expo SDK, package and EAS documentation before changes. Check package maintenance, license and SDK compatibility; prefer Expo modules. SDK 58 was current at discovery, but recheck when upgrading.
3. **Server contract:** Inspect sibling dekaerp's Scribe files read-only. Update api-gaps.md, mark proposals as proposals, and use a mock server with synthetic data. Never call production or edit the server repository.
4. **Security and session:** Design around SecureStore, server-controlled permissions and company scoping. Test logout and 401 cleanup, including cache and queued data. Never persist tokens in SQLite or logs.
5. **Offline field work:** Test ordered replay, stable idempotency keys, interrupted requests, permanent refusals, company isolation, and last-synced timestamps. Do not queue payments or confirmed invoices.
6. **Quality and release:** Add lint, strict typecheck, Jest/RNTL and CI; record exact results. Test the pilot flows on an appropriate Android device, then configure EAS internal distribution and document any account or credential prerequisites.
7. **Continuity:** Update progress.md after each meaningful step with changed files, decisions, commands, results, blockers and the next action. Do not push.

No dedicated local Expo/React Native, offline synchronization, accessibility or mobile security skill was identified in the supplied skill catalog. Use the project brief and current authoritative documentation for those tasks; do not assume a similarly named web or backend skill applies.
