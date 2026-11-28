# Deployment

Target: Vercel Hobby (personal non-commercial use), Supabase Free, and explicitly selected free AI tiers. Deployment authority and actual progress are scoped by the current update below; the broader release checklist is not automatically approved.

## Current authorized source rollout — 2026-11-29

The user explicitly approved continuing hosting through the existing GitHub `main` → Vercel project/domain. Source **`7ad17c318e4301abc000df83efed44da3097ab6c`** is now deployed: Vercel **`8m4HXMVFBsFxd1Ypgu3s9Q7Wzs7S`**, Ready / Production, **https://moneymm.vercel.app**. Actual authenticated AI/Planning sidebars and narrow-viewport More menu were verified, alongside anonymous HTTP/Auth/CSRF/CSP checks. No new project, environment variable, billing, hosted migration or personal financial test write occurred. Migration 006 remains a separately reviewed hosted schema action: the live app keeps extraction working and shows the setup notice for app commands. See PROJECT_STATUS for exact verification and client/network/PWA/operational boundaries. The pending/local sections below describe pre-rollout implementation state; they do not mean the new navigation source is still offline.

## Pending persistent-navigation release — 2026-11-29

Shared account menus, route skeletons, request deduplication, Proxy token-refresh optimization, parallel AI reads and chart splitting are local changes, not deployed. **These changes need no SQL/environment/provider/billing change.** Existing protected pages/API server verification and private no-store remain. Request an approved source release through the existing GitHub/Vercel integration and verify exact SHA/Ready status; use real disposable sessions for hosted page timings and cross-account acceptance, not personal ledger writes. Local verification is 495 normal tests, 126 separate real-component browser-layout checks, 10 production E2E and build/lint/typecheck. This does not prove a hosted latency improvement. The independently pending AI-command feature below still needs migration 006; do not replay previous SQL for a menu/layout update.

## Pending AI app-command release — 2026-11-29

This new feature is implemented locally, **not deployed and migration 006 not applied remotely**. The earlier 2026-11-28 release below is already complete; it is not evidence that these new commands are online. No new credentials, environment variables, provider/model, paid plan or storage bucket are needed.

1. Review/backup the existing Supabase installation and obtain approval for this incremental hosted schema change/source release. The existing project has migrations 001–005: run **only `supabase/migrations/202611290006_ai_commands.sql` once** in its SQL Editor. Do not rerun 005, foundation/profile setup or the combined `phase2_setup.sql`. A fresh installation instead applies all six numbered migrations once in filename order.
2. Review function grants/RLS: `ai_state`, `ai_request_finish`, `ai_confirm` and `ai_discard_draft` are authenticated-only; `ai_command_revision` and all `*_before_commands` wrappers must not be client-executable. Existing owner isolation and financial mutation validation remain active. Do not add service-role credentials to the app.
3. After approval, commit reviewed source/tests/docs/migration and push through the existing GitHub → Vercel project integration. Keep secrets only in private local/Vercel environment. Verify exact SHA and Ready status. No deployment has been triggered for this feature.
4. Reload the authenticated AI page: capability should be `command_version:1`, **AI ကို လုပ်ခိုင်းရန်** available, and the displayed default wallet sensible. Missing migration keeps old extraction usable and gives a setup notice for commands; it must not dispatch a command to the provider.
5. Verify food/savings previews first and discard them; never seed personal records to demonstrate AI. Actual hosted financial write/cross-owner/concurrent-retry acceptance needs deliberate disposable test accounts and approval. An app rollback does not undo SQL; this migration retains compatible legacy extraction/chat/budget functions. Do not reset/drop the database.

Latest authorization (2026-11-28): the user explicitly requested fixing remaining issues and publishing the existing source through GitHub to the existing Vercel project. Reviewed app/Burmese/security/AI changes may now be committed/pushed to `haw-hub/money-MM` `main`, triggering its existing production integration. No new project, paid service, billing change, migration replay or personal financial mutation is authorized/needed. Verify the exact GitHub SHA, Vercel status/domain and production behavior before claiming success; record unresolved operational acceptance separately. PROJECT_STATUS contains current progress. The older configuration-only scope below and “do not deploy yet” audit runbook are historical approval gates, not a veto of this new explicit instruction or proof that every public-production acceptance test passed.

Executed result: app source `3ec326cb7a0c0102bbf1c800538c7f6d8bfad5a7` was pushed through GitHub and Vercel deployment `2s1ZguY9K6Nvxf3CsZ3AZGJwUMDP` became Ready/Current on **https://moneymm.vercel.app**. New Burmese authenticated AI UI/local help, unchanged local-help usage, production nonce/frame/no-store protection, Auth/CSRF denial and packaged OCR/PWA assets were verified. Separate live synthetic cloud chat checks passed 2/2. No SQL, environment, billing or personal financial records changed. The Mac-side anonymous Supabase diagnostic timed out, but the dashboard is Healthy and Vercel-side authenticated reads succeed. Broader hosted/operational gates remain open; exact results are in PROJECT_STATUS.

Current exception/update (2026-11-28): the owner already deployed the existing GitHub commit to `moneymm.vercel.app` and explicitly authorized adding the existing Local Groq configuration and redeploying that current source. Seven Production-only Secret AI variables were saved; the agent's redeploy attempt stopped at Vercel authenticator verification. A later read-only review now sees configured Groq UI, usage and a saved AI answer; the owner’s rollout/build logs were not inspected. New local answer-quality/Burmese/CSP changes remain uncommitted/unpushed and **are not deployed**. No billing, Git push, Local source release or Supabase migration is authorized by the earlier narrow configuration action. Complete any required identity verification inside Vercel, never expose OTP/key values in chat, and verify deployment Ready before claiming a new rollout. The original approval-gated runbook below remains the broader public-release checklist, not proof that those acceptance gates passed.

1. Create separate Supabase project and apply versioned migrations after review.
2. Configure Vercel environment variables from `.env.example`; never commit values.
3. Set auth redirect URLs, verify RLS using two test users, and set AI provider/model only after current availability/region/privacy review.
4. Run lint, typecheck, tests, and production build.
5. Deploy preview, complete mobile/security QA, then promote manually.

The current audit was executed on Node.js 26.5.1 and pnpm 11.25.0. Use an explicit Vercel Node 26.x setting for parity; Node 24.x remains a tooling-compatible alternative but was not rerun in this audit. Custom domain purchases, paid services, analytics, and billing remain disabled unless separately authorized.

## Approval-gated release runbook (prepared 2026-11-27–28; not executed)

**Do not deploy yet.** Currency guard, OCR cancellation, CSP/frame protection and calendar touch-target fixes are now implemented and locally verified; see the current remediation in PROJECT_STATUS. Complete the remaining hosted/operational acceptance gates before release. No migration replay is required. Document routes now render dynamically for per-request CSP nonces (including preview); do not enable static export/shared HTML caching. Preparation below is not authorization to create projects, connect Git integrations, send mail, apply SQL, promote a build or enable billing.

### 1. Capture a safe release candidate

- Review `git status --short`: the current checkout contains many untracked feature files and existing changes. Capture a reviewed release commit including `src`, `messages`, `supabase/migrations`, `public` source icons/fallback/SW, scripts, tests, docs, lockfile and build configuration. No commit/push was done by this audit.
- Never include `.env.local`, tokens, database dumps, account screenshots, node_modules, `.next*` or generated `public/ocr`. Blank `.env.example` keys are templates only. Check Git history as well as the current snapshot for secrets; if a key was previously shared/committed, rotate it through the owner before release.
- From the intended release commit run `pnpm install --frozen-lockfile`, lint, typecheck, normal tests, build and `pnpm test:e2e`. The audit used macOS ARM64; do not claim a Linux/Vercel build until one actually passes. No version downgrade or lockfile regeneration should be used to hide installation failures.

### 2. Configure Supabase only after approval

- Prefer a separate disposable staging project within the account's actual free allowance; do not enable paid branching. Existing current project already has migrations 001–005: **do not replay them**. On a truly fresh project, review/apply the five files in filename order exactly once. Do not combine the first two files with `phase2_setup.sql`; it is an alternative combined copy, not a sixth migration. Phase 6 needs no migration.
- Set the final HTTPS Site URL and allow only exact owned callback paths, e.g. `https://<approved-host>/auth/callback` and `https://<approved-host>/auth/callback?next=/reset-password`. Placeholders are not real deployment URLs. Keep localhost for development; use separately approved exact preview hosts. Avoid broad production wildcard redirects. [Redirect guidance](https://supabase.com/docs/guides/auth/redirect-urls).
- Keep email confirmation on. Review the signup/recovery token-hash templates documented below, including which environment `.SiteURL` targets; cross-device verification and password reset must be exercised with deliberate test accounts. Do not log callback query strings, tokens or email contents.
- Verify SMTP before inviting users. Supabase's default sender only delivers to project-team authorized addresses, has a currently documented two-per-hour limit, and is unsuitable for general production users. Actual SMTP configuration was not accessible to this audit. An operator must choose and verify a suitable unbilled arrangement; do not buy a mail plan or disable email confirmation to work around it. [SMTP restrictions](https://supabase.com/docs/guides/auth/auth-smtp).
- Verify database RLS/grants/functions using the read-only SQL below and two real test sessions. Anonymous permission denial alone cannot prove authenticated isolation. Do not use a service-role key in this application. No receipt storage bucket is needed.
- Establish an encrypted off-device backup and perform a disposable restore drill before storing important finances. Review current free-plan backup/availability limitations; do not assume downloadable backups/PITR or continuous uptime. No paid backup feature or synthetic keep-alive automation was enabled. [Production checklist](https://supabase.com/docs/guides/deployment/going-into-prod).

Read-only SQL Editor inventory for the owner (not run remotely by this audit):

```sql
select c.relname, c.relrowsecurity, c.relforcerowsecurity
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind in ('r','p')
order by c.relname;

select tablename, policyname, roles, cmd, qual, with_check
from pg_policies where schemaname='public'
order by tablename, policyname;

select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema='public' and grantee in ('anon','authenticated','PUBLIC')
order by table_name, grantee, privilege_type;

select p.proname, p.prosecdef, p.proconfig,
       has_function_privilege('anon',p.oid,'EXECUTE') as anon_execute,
       has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_execute
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in (
 'complete_onboarding','update_own_profile','delete_own_account',
 'finance_snapshot','finance_mutate','planning_snapshot','planning_mutate',
 'ai_state','ai_settings_save','ai_request_begin','ai_request_finish',
 'ai_delete_conversation','ai_confirm')
order by p.proname;

select relname, reloptions from pg_class
where oid='public.transfers'::regclass;
```

Expected: 18 application tables have RLS enabled; 16 owner-scoped tables force RLS. The two private AI policy/global tables have no client grants and do not force RLS. No anonymous access to the listed application tables/functions should be present. Ledger/planning/AI tables are SELECT-only for their owner; finance_requests and global policy/counter have no client table grants. Foundation profile/settings column updates and owned category mutations are intentional: also inspect `information_schema.column_privileges` against migrations. The transfer view uses `security_invoker=true`. Elevated functions have an empty search path and derive identity from `auth.uid()`. These observations still require actual user A/B queries, not just catalog flags.

### 3. Configure Vercel only after approval

1. Confirm personal/non-commercial use is eligible for Hobby; do not select a Pro trial, add card details or purchase a domain. Imports/Git pushes can trigger deployment, so obtain approval before connecting/importing. [Vercel Hobby](https://vercel.com/docs/plans/hobby), [fair-use restrictions](https://vercel.com/docs/limits/fair-use-guidelines).
2. Use framework **Next.js**, root directory the repository root, Node **26.x**, and the default Next.js output (not static export / `out`). The app requires a server for Auth/private APIs. [Next.js support](https://vercel.com/docs/frameworks/full-stack/nextjs), [Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).
3. Pin pnpm **11.25.0**, not whichever older pnpm an install override happens to choose. One explicit install command is `npx --yes pnpm@11.25.0 install --frozen-lockfile`, with build command `npx --yes pnpm@11.25.0 build`. Alternatively use the platform's supported Corepack/packageManager workflow and verify the exact version in build logs. This exact cloud workflow is prepared, not yet tested on Vercel. [Package-manager selection](https://vercel.com/docs/package-managers).
4. Keep Preview and Production variables separate, with a staging Supabase project for destructive acceptance. Do not use `MONEY_MM_E2E_BUILD=1` in a deployment: it selects the isolated test output. Environment changes require a new build/deployment, not edits to an already running build. [Environment configuration](https://vercel.com/docs/environment-variables).

| Variable | Scope / instruction |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Selected environment's actual project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public publishable key; legacy ANON_KEY is alternative, not service role |
| `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` | `false` unless separately configured/tested in Supabase |
| `AI_PROVIDER` / `AI_FALLBACK_PROVIDER` | `groq` / `none`; keep Gemini finance blocked |
| `GROQ_API_KEY` / `GROQ_MODEL` | Server-only, owner-supplied eligible account/model; never expose via NEXT_PUBLIC_ |
| `GROQ_FREE_TIER_CONFIRMED` | `false` until operator eligibility/free/data-control review; not a billing guarantee |
| `AI_DAILY_USER_LIMIT` / `AI_DAILY_GLOBAL_LIMIT` | At most default `20` / `100`; consider lower values during private beta |
| `GEMINI_API_KEY` / `GEMINI_MODEL` / `GEMINI_FREE_TIER_CONFIRMED` | Unnecessary for this release; leave blank / `false` |

5. Use `pnpm build`, which prepares generated same-origin OCR assets before Next builds. Verify deployed worker/core/eng/mya paths and both PNG icons return 200 unchanged. No receipt image should appear in a network upload, server logs or storage. Do not eagerly add 28 MB of OCR assets to the service-worker cache.
6. Keep the current provider 429 failure as a real capacity gate. Recheck only after the owner verifies actual provider reset/limits. Do not hammer retries, rotate accounts/keys to evade quotas, switch to paid models, or silently enable Gemini. App database attempt limits cannot guarantee provider capacity.

### 4. Acceptance and rollback gates

Before approval to release, use two disposable users to verify owner A/B read/RPC isolation and simultaneous exact retry/conflict/atomicity flows; signup/verification/recovery/logout/session revocation; deliberately created transfers/refunds/bills/AI-confirmation in staging; light/dark populated mobile views; server no-store and security headers; receipt consent/cancel/no upload; PWA install/update/offline behavior on real iOS/Android. Verify provider consent defaults off and no-confirmation means no ledger write. No public signup acceptance is possible on default restricted mail alone.

For any approved future release, record its exact commit, environment, applied migration list and tested backup. If it fails, stop further writes as appropriate and restore a compatible previous app version via the approved rollback procedure. Vercel rollback does **not** undo Supabase migrations or external financial effects; prefer tested forward-fix migrations, never reset/drop the existing database or replay applied setup. Environment values may differ across old deployments. [Vercel rollback behavior](https://vercel.com/docs/instant-rollback).

All steps above remain pending approval/acceptance. No cloud resource, account, deployment, secret, SMTP integration, paid tier or backup service was created by the audit.

## Configure Phase 2 (fresh Supabase project)

1. Create a Supabase Free project in your own account. No project, credentials or billing have been created by the agent.
2. In the SQL editor apply `supabase/migrations/202611260001_foundation.sql`, then `202611260002_profile.sql`. Alternatively run the exact combined copy `supabase/phase2_setup.sql` once; it ends with a table/RLS verification query. Use one alternative only. These are additive migrations and are intended for a fresh Money MM schema. Review naming conflicts first on an existing project. Users registered before the registration trigger need a separately reviewed backfill; the current setup assumes registration occurs after migrations.
3. Copy `.env.example` to ignored `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY`). Do not add a service-role key. Restart development and rebuild after changing public environment variables.
4. In Supabase Authentication URL Configuration set Site URL to `http://localhost:3000` for local development. Add `http://localhost:3000/auth/callback` and `http://localhost:3000/auth/callback?next=/reset-password` to allowed redirect URLs. Add the exact HTTPS production equivalents when deployment is approved. Use one consistent host; PKCE verification cookies are host-bound.
5. Enable email/password and email confirmation. For cross-device email links use the documented Supabase email-template pattern: `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=signup` for signup and `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery` for recovery. Default PKCE code links work when opened in the initiating browser. Avoid logging callback URLs.
6. For optional Google sign-in, configure the provider in Supabase first and set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`. Leave false otherwise. No provider credentials are invented or required for password login.
7. Register two test accounts, confirm email, complete onboarding, reload and verify saved settings/opening wallets. Exercise password recovery, logout, expired callbacks and account deletion on a disposable test account. Repeat row-level security checks using both users' real sessions. Confirm refresh/revocation behavior and private no-store headers.

The unconfigured login displays a setup notice; `/preview` remains available for UI review. No local mock authentication or fabricated success is used. See `docs/TEST_PLAN.md` for test layers and limits. External application deployment is not included.

After configuration, `pnpm check:supabase` performs anonymous read-only Auth/table availability checks using `.env.local` without printing credentials or records. `migration_missing` means the schema must be applied first. Access denied can be the expected anonymous least-privilege response; it does not by itself verify authenticated RLS. The diagnostic exits nonzero for missing schema or unexpected failures.

## Phase 3 migration and verification

After Phase 2, apply **only** `supabase/migrations/202611260003_finance.sql` once. Do not rerun `phase2_setup.sql` or combine it with the already-applied migrations. The user applied this incremental migration during implementation; live ledger/transfer anonymous checks now return permission denied, and the authenticated app successfully loads `finance_snapshot()`.

`pnpm check:supabase --phase3` checks the ledger and transfer view in addition to the Phase 2 schema. Real wallet/transaction writes should be exercised using deliberate user records or a separate disposable test account; the agent has not seeded the personal ledger. For concurrency acceptance, use two sessions of the same test owner and verify duplicate request handling, stale-version rejection and transfer/refund atomicity.

`pnpm test:e2e` builds a separate `.next-e2e` output with public Supabase variables explicitly empty before launching Chromium. It disables real Auth/account access and leaves the real development account separate. Next still reads `.env.local` for other variables, so this is not a fully hermetic secret-free build. No provider inference occurs in those E2E tests; client-secret exposure is checked separately. Generated output is ignored by Git and lint. `pnpm build` remains the actual configured production-build check.

Official references reviewed for Phase 2: [Supabase SSR clients](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [password authentication](https://supabase.com/docs/guides/auth/passwords), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security). Recheck free-tier/email limits in the actual project before inviting users.

## Phase 4 migration (current action)

For an existing Phase 3 installation, review and run **only** `supabase/migrations/202611260004_planning.sql` once in Supabase SQL Editor. It is transactional; do not rerun prior setup scripts. No new environment variables or privileged credentials are required. The current user has now applied this migration: anonymous checks pass and authenticated planning reads work. Do not rerun it on this project. The agent has not applied hosted SQL or seeded the personal account.

Run `pnpm check:supabase --phase4`; missing schema exits nonzero, while anonymous denial is expected after application. Reload `/app/planning` and verify an empty real page (not fixtures). Create only deliberate records or use disposable accounts for acceptance. Check two-user RLS, duplicate confirmations in simultaneous sessions, atomic template conflicts, bill/refund/delete/restore consistency, overdue recurrence catchup and all seven responsive widths. Do not turn on any unattended financial writes: Phase 4 uses explicitly confirmed in-app execution, not cron/push/email/SMS.

## Phase 5 configuration (no billing)

1. For an existing Phase 4 installation, review/apply **only** `supabase/migrations/202611270005_ai.sql` once. The current user has already applied it: all AI anonymous-access checks pass and authenticated state/UI loads. Do not rerun it or prior migrations. `pnpm check:supabase --phase5` checks schema/anonymous denial without logging credentials or rows; current hosted availability is recorded in PROJECT_STATUS.
2. In ignored `.env.local`, set `AI_PROVIDER=groq`, `AI_FALLBACK_PROVIDER=none`, a private `GROQ_API_KEY` and operator-selected `GROQ_MODEL`. Do not use `NEXT_PUBLIC_` for AI keys. Verify the exact model currently supports strict structured outputs and is available under the account's actual free-tier limits. No model ID/key is supplied by the agent.
3. Verify region/account/use eligibility, provider data controls and unbilled/free-tier status before setting `GROQ_FREE_TIER_CONFIRMED=true`. This is an operator attestation; the app cannot infer billing status from a key. Never add billing or use a paid tier for these tests. Recheck current [Groq model/output documentation](https://console.groq.com/docs/structured-outputs), [rate limits](https://console.groq.com/docs/rate-limits) and [data controls](https://console.groq.com/docs/your-data).
4. Leave Gemini disabled for personal financial data. Current [Gemini unpaid terms](https://ai.google.dev/gemini-api/terms) prohibit personal/sensitive submissions and [supported regions](https://ai.google.dev/gemini-api/docs/available-regions) omit Myanmar. Its adapter is contract-tested only; no flag enables real financial calls or paid/region workarounds.
5. Optional `AI_DAILY_USER_LIMIT`/`AI_DAILY_GLOBAL_LIMIT` lower the default 20/100 attempt caps. Raising environment values cannot raise database policy caps. Global/user counts reset on UTC day boundaries, not user-local midnight. Each retry/failure consumes a slot; provider limits may be lower. Changing policy requires a reviewed admin migration, not a client RPC.
6. Restart/rebuild after configuration. Open `/app/ai`, explicitly consent to the configured provider and, separately, aggregate-summary sharing if using chat/budgets. History retention is off by default and history is not automatically resent. Begin live inference with nonsensitive synthetic prompts only, without confirming financial writes. Validate Myanmar quality and actual model support before personal use. Manual finance works without AI.
7. On disposable accounts verify hosted owner isolation, quota concurrency, explicit atomic confirmation/retry/rollback, history deletion/retention and provider outage behavior. Do not seed the real personal ledger, save secrets in chat, or claim live verification from mocks. Private Groq configuration and the operator flag are now present; four synthetic live checks passed. This is not a billing-status or broad model-quality guarantee.

## Phase 6 local assets and PWA

No migration, storage bucket, OCR/cloud key or additional paid service is needed. `pnpm dev`/`pnpm build` generate self-hosted OCR worker/core/English+Myanmar language assets and PNG install icons from installed packages. If invoking `next build` directly, run `pnpm prepare:ocr` first. Keep generated `public/ocr` in the deployment artifact but out of source control; serve its static JS/WASM/gzip files unchanged. The locked OCR assets are roughly 28 MB total, with only the chosen runtime/languages downloaded on demand after local consent, not eagerly precached. Dependency donation postinstall is disabled.

Worker v4 waits for user-controlled update activation; it never forces a reload. It precaches only public fallback/icons and never account/report/API/RSC/OCR image data. Version 4 refreshes the revised Burmese offline copy. HTTPS or localhost is required for service workers/install prompts. Verify installation separately on target iOS/Android browsers (iOS may require the browser's manual Add to Home Screen UI), and verify slow-device OCR memory/accuracy before release. No claim of full offline finance/sync or production readiness is made. Publishing remains unauthorized.
