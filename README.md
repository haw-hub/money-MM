# Money MM — AI Personal Finance

Personal app: **https://moneymm.vercel.app**. The user-authorized GitHub → Vercel release is live; exact source/deployment, verification and remaining acceptance limits are recorded in [`docs/PROJECT_STATUS.md`](./docs/PROJECT_STATUS.md). No paid service or hosted financial test records were enabled.

**2026-11-29 release is live:** source `7ad17c3` deployed successfully through GitHub → Vercel to **https://moneymm.vercel.app**. New navigation was verified on the authenticated AI/Planning pages and narrow-viewport More menu. **Migration 006 is not applied**: legacy AI remains available, but new savings/edit/delete commands still show a setup notice. No billing, environment or personal financial records changed. Exact release/remaining boundaries are in PROJECT_STATUS.

**Navigation update (deployed 2026-11-29):** one persistent account sidebar/mobile menu now covers every `/app` page, including Planning/AI, with More for all destinations. Lightweight route skeletons, reduced duplicate reads/Auth work, parallel AI-state loading and a lazy Home chart improve the navigation path without caching private balances or removing server checks. No new SQL is needed for this update. Verification: 495 normal tests, 126 isolated browser-layout checks, 10 production E2E and build/lint/typecheck pass. Hosted numerical speed/cold-start/real-device acceptance is not yet measured.

**2026-11-29 pending activation:** conversational **Control with AI** source is deployed but capability-gated. It defaults clear food/saving requests to today/the displayed wallet, and proposes savings transfers, entry edits/deletes, wallet changes and planning actions with one explicit confirmation. New migration `202611290006_ai_commands.sql` is tested locally but **not applied to the hosted project**; the live UI confirms the setup notice. Existing hosted migrations remain 001–005. Review/approve/apply only 006 once; do not replay setup. No new key or paid provider is needed. Feature verification before rollout: 474 normal tests, 10 Chromium E2E and four synthetic live command checks passed; latest full regression counts are above/TEST_PLAN.

Mobile-first, bilingual personal finance for Myanmar. Phases 1–4 provide the exact financial ledger and planning system. Phase 5 adds bilingual AI extraction/confirmation, fact-grounded chat, budget proposals, privacy controls and persistent quotas. Phase 6 adds reports, calendar, filtered CSV, explicit-consent local receipt OCR and install/offline PWA refinements. All five hosted migrations are applied; Phase 6 needs no new SQL. AI is optional and requires an operator-verified eligible free-tier key/model and consent. This is not yet production-ready.

## Local development

Requirements: Node.js 24 LTS recommended and pnpm 11.25.0.

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000/login`. Without credentials, Auth shows a setup notice. The isolated Phase 1 design fixture remains at `/preview` with labeled demo figures. Authenticated routes `/app`, `/app/records` and `/app/wallets` use actual persisted records, with zero/empty states for new accounts. `/app/settings` edits profile/preferences.

For a fresh project, copy `.env.example` to `.env.local`, enter a real Supabase URL/publishable key and apply all six numbered migrations in filename order once. Existing installations apply only unapplied migrations: the current hosted project has 001–005, so commands need only `202611290006_ai_commands.sql`. Never rerun setup/applied SQL. Restart/rebuild after environment changes. No service-role key is required, and core finance needs no AI key. Full configuration: [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md).

Open `/app/planning` for monthly/category budgets, fixed/custom percentage allocation, reservations, shared funding pots, goals, bills, recurring rules, custom spending horizon and in-app reminders. Funding is an earmark of existing assets, never fictional income. Confirmed payments create a single linked expense; recurrence runs only after confirmation. There is no automatic salary receipt or external notification delivery.

Open `/app/reports` for exact selected-period/wallet totals, comparisons, responsive charts and CSV, and `/app/calendar` for recorded vs planned events. At `/app/ai`, receipt recognition requires separate local-processing consent; images never leave the browser. Review/remove sensitive text before separately asking AI. `pnpm dev`, `pnpm build` and E2E prepare same-origin English/Myanmar OCR assets and install icons from locked dependencies; generated `public/ocr` is ignored. OCR is loaded only on demand, not during dashboard startup. No offline write queue or financial data cache is provided.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

`pnpm test:e2e` creates a separate Auth-disabled production build in `.next-e2e`, then tests port 3100. Public Supabase settings are overridden empty; Next still reads other `.env.local` settings, so it is not a fully hermetic secret-free environment. SQL tests execute actual migrations/functions/policies in PGlite, with Supabase platform auth primitives emulated. API/form tests mock provider transport. Tests do not inject financial records into the live personal account.

Open `/app/ai` for private provider/summary/history choices, extraction/chat/budget requests and editable unconfirmed proposals. Configure an operator-verified free-tier Groq account/model and `GROQ_FREE_TIER_CONFIRMED=true` only after reviewing current eligibility, quotas and data terms. Gemini compatibility is implemented but real personal-finance calls are policy-blocked under its current unpaid terms. No key/model is invented, no paid switch occurs, and no live inference is claimed without credentials. See [`docs/AI_SPECIFICATION.md`](./docs/AI_SPECIFICATION.md).

Answer-quality improvements add reviewed bilingual app-help without cloud/quota use, more grounded Burmese prompts, exact inline app-rendered figures and independently opt-in recent excerpts for follow-ups. History is never automatically fetched/resent; excerpt sharing resets per question. Provider HTTP 429 stops without an automatic resend and has its own understandable message. The user has now authorized publishing through the existing GitHub/Vercel integration; exact rollout progress is in PROJECT_STATUS. The final narrow synthetic chat-quality check passed 2/2; this does not guarantee universal AI quality or capacity.

Run `pnpm check:supabase --phase5` for the older Phase 5 anonymous schema/access checks (missing migrations exit nonzero); this does not verify command capability or hosted two-owner isolation. Actual results, previous authorized deployment and pending migration/release boundaries live in [`docs/PROJECT_STATUS.md`](./docs/PROJECT_STATUS.md). No hosted SQL or paid service was enabled for the new app-command feature.

User-authorized post-audit remediation fixed currency validation, immediate OCR initialization cancellation, CSP/frame protection and narrow-phone calendar targets, and rewrote Burmese UI copy/default-category display without renaming stored user data. Latest checks: 404 normal tests passed (six live tests skipped by default), two separately enabled live chat-quality checks passed, 10 Chromium E2E, frozen install/lint/typecheck/build and whitespace checks passed. The earlier authenticated light/dark responsive review remains documented separately. Full-history scale risk and hosted/operational acceptance remain; the latest Mac-side Supabase recheck timed out and does not prove Vercel-side availability. The user has now explicitly authorized source publication through GitHub to the existing Vercel app. Read the latest PROJECT_STATUS/deployment update for actual rollout results, not older approval boundaries.
