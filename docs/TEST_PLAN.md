# Test Plan

Unit tests cover money formatting now and every finance invariant in Phase 3. Integration tests will use two users to prove RLS isolation, invalid amounts/ownership rejection, idempotency, atomic transfer rollback, and AI confirmation enforcement. Playwright will cover auth, onboarding, wallets, transactions, transfer, budgets, goals, preview-only AI writes, locale, theme, empty/error states, and navigation.

Responsive screenshot targets: 320, 375, 390, 430, 768, 1024, and 1440px. CI gates: lint, TypeScript, unit/integration tests, E2E on supported environment, production build, secret scan. Live provider/database tests are reported separately from local tests.

## Phase 2 executed layers

- `tests/integration/database.test.ts`: executes both actual SQL migrations unchanged in PGlite PostgreSQL. Only Supabase's platform `auth.users`, `auth.uid()` and roles are test fixtures. Checks default provisioning, cross-user SELECT/UPDATE/DELETE denial, forged ownership, anonymous rejection, column grants, atomic/retry-safe onboarding, invalid timezone/money rejection, profile scoping, and self-deletion cascades. Does not test a hosted PostgREST/Auth deployment.
- `tests/integration/auth-routes.test.ts`: mocked Supabase transport, real handlers. Checks unauthenticated endpoints, strict identity rejection, password reauthentication on deletion, registration callback, and sanitized errors.
- `tests/unit/profile-form.test.tsx`: actual React Hook Form/Zod UI with mocked HTTP. Checks optional skip/save, invalid profile rejection, bilingual labels, wallet row controls.
- `tests/unit/account-validation.test.ts`: amount/timezone/password/confirmation validation, same-origin writes and limiter.
- `tests/unit/service-worker.test.ts`: executes the worker in a sandbox to prove private API/RSC/auth requests are not intercepted and only public offline assets are precached.
- `tests/e2e/foundation.spec.ts`: real Chromium against credential-free production server; setup/disabled state, locale/navigation, protected route redirects, expired callback/open-redirect prevention, cross-origin denial and 320–1440px screenshots without overflow/hydration errors.

Run `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, then `pnpm test:e2e` (requires `pnpm exec playwright install chromium` once). E2E runs on port 3100 and owns/stops its server. Store screenshots/traces under ignored `test-results/`.

Real Supabase is now configured and the existing authenticated account can read its saved profile and finance snapshot. Hosted email recovery, optional Google OAuth, refresh/revocation, cross-user RLS and account deletion still need deliberate disposable-account sessions. SQL ledger idempotency/rollback tests are implemented in Phase 3; AI-confirmation tests remain Phase 5.

## Phase 3 coverage

- `finance-engine.test.ts`: income/expense/opening/refund/adjustment classification; transfer conservation; edits/deletes; included/archived/dedicated savings; funding deduplication; negative balances; exact huge totals; daily double-count prevention; overspend; zero days; missing schedules; salary clamping; leap years and Yangon month transitions.
- `ledger.test.ts`: all real migrations in PGlite; persistent request receipts, retry-after-delete, payload conflicts, optimistic versions, owner/category/wallet checks, refund caps, deleted-original protection, future/fraction rejection, immutable opening funds, archived/history wallet rules, invoker-view RLS and account-deletion cascades. SQL-generated snapshots are passed to the finance engine to reconcile all transaction types.
- `finance-api.test.ts`: authenticated transport mocks verify origin/session rejection, strict input, exact request-key forwarding, safe errors and honest migration-required state.
- `finance-forms.test.tsx`: real dialogs/forms with mocked transport verify explicit save/cancel, integer strings, refund selection, stale conflicts and frozen identical-body/key retry after a network failure.
- `finance-validation.test.ts`: invalid inputs, forged ownership, same-wallet transfers, invalid dates, record filters and CSV formula-injection handling.
- `finance-dashboard.test.tsx`: supplied SQL-shaped fixtures are calculated by the real engine, then rendered by the actual dashboard. Checks real values/description, no old demo account, privacy masking and honest empty-record state. No live account is modified.

Run `pnpm test:e2e` directly: it creates its own credential-free `.next-e2e` build before the six Chromium tests. Protected-route checks now include records and wallets. This suite does not claim authenticated ledger writes were exercised against hosted Supabase. Live UI review uses the existing authenticated account read-only; financial writes are verified locally to preserve the user's empty ledger. Full hosted two-user/concurrent-write tests remain explicitly separate. AI-confirmation tests remain Phase 5.

## Phase 4 executed coverage

- `planning.test.ts`: actual BigInt planning engine over isolated fixtures: shared protection, savings, funded bill/refund/delete/release, reservation fulfillment, archived/excluded wallets, shortfalls, real goal backing across distinct pots, monthly budgets/refunds/comparison, completion estimates, custom periods, notifications and input validation. Regression tests cover excluded/savings-wallet spending and savings overdrafts in the core daily engine.
- `planning-db.test.ts`: all actual migrations in local PostgreSQL: fund/contribution audit idempotency, goal/reservation links, single bill/fulfillment payments, tombstones and same-ID restore, month/year/leap/custom intervals, 100-row catchup, immutable anchors/stale edits, pause, future dates, source metadata, owner RLS/write denial, account cascade, atomic templates/conflict rollback, planning-period CAS, failed-run rollback and persistent receipt conflicts.
- `planning-api.test.ts`: mocked Supabase transport, real handler; verified auth/origin, strict identity/body checks, exact request forwarding, sanitized conflicts and missing-migration errors.
- `planning-ui.test.tsx`: real React UI and mocked HTTP; bilingual/empty presentation, explicit confirmation/cancel, budget/goal/fund creation, duplicate-category template rejection, exact money strings, network-uncertain frozen identical-request retry.
- `finance-service.test.ts`: actual load service with mocked transport; new snapshot calculations, honest legacy fallback only on missing migration, no fallback on permission/network failures, and malformed-data rejection.
- Chromium's six credential-free production tests now include `/app/planning` protected-route rejection. They are not hosted authenticated planning-write tests. Local PGlite does not emulate multiple real Supabase sessions concurrently.

The user has applied migration 004. Hosted anonymous denial checks pass, the authenticated empty planning snapshot/page loads, dashboard/planning have no overflow at 320–1440px, and a real budget modal opens/cancels without a write. Fresh reload across Yangon midnight updates the date/horizon. Remaining acceptance uses deliberate records or disposable accounts: hosted owner A/B isolation, simultaneous bill/rule confirmations, refund/delete/restore after funding and reopening for overdue items. Never seed the user's personal finances. All command outcomes and browser limits are recorded in PROJECT_STATUS.

## Phase 5 coverage

- `ai-domain.test.ts`: Myanmar numerals/magnitudes/separators, fractional/identifier rejection, bilingual owned-name resolution, amount/date/wallet hallucination guards, ambiguous/archived/future/duplicate proposals, strict output schemas, budget versions/preview totals and exact code-rendered chat facts.
- `ai-providers.test.ts`: isolated mocked fetch; missing/unchecked credentials, configurable models/fixed endpoints/header secrets, structured-output request contracts, no tools/paid tier, sanitized rate/server/truncated/oversized responses. Gemini transport is not an enabled personal-finance provider.
- `ai-service.test.ts`: mocked provider/database transport; draft-only generation, no implicit confirmation, privacy and currency rejection before outbound requests, no unconsented/policy-blocked fallback, separate retry reservations, quota denial, minimized context and invalid output failure.
- `ai-api.test.ts`: real route with mocked services; authentication/origin/strict input, explicit confirmation, exact receipt forwarding, no provider call during confirmation, post-commit-read failure safety and sanitized quota/provider errors.
- `ai-db.test.ts`: actual migrations/functions in PostgreSQL; consent defaults/revocation, persistent request identity, user/global quotas and direct-RPC cap clamping, failure counting, draft-only generation, expiry/duplicate checks, explicit confirmation, atomic rollback/retries/one-time apply, RLS/grants, retained/off history, deletion/cascade, payload scrubbing and AI provenance.
- `ai-ui.test.tsx`: real UI with mocked network; honest unconfigured/manual state, Burmese labels, editable unconfirmed extraction/budget previews, cancel, explicit edited confirmation, and exact-body/key retry with frozen fields after network uncertainty.
- Chromium's six credential-free production tests now protect `/app/ai` as well. They do not execute authenticated provider inference or hosted financial writes.

Live inference requires an operator-verified unbilled eligible account/model, private server key and user consent. Use nonsensitive synthetic prompts first, without saving financial records. Test Burmese quality, actual model JSON support, provider quota/timeouts, consent revocation and no-provider fallback separately. Never enable billing or bypass region restrictions for verification. Private Groq configuration/attestation now exists; the four explicitly requested synthetic live smoke checks passed, not a general model-quality or eligibility guarantee. Gemini financial requests remain policy-blocked even if a key appears. Hosted migration/read-only UI status and exact command results are in PROJECT_STATUS.

The user has now applied migration 005. Live anonymous denial checks pass; the authenticated actual AI page/state loads with no prompts/history/consents created by the agent. Unconfigured UI fits all seven required widths; privacy/tab navigation works without outbound AI calls and generation remains disabled. This does not verify generated-preview rendering with live responses or hosted confirmation concurrency.

## Phase 6 executed coverage

- `reports.test.ts`: exact huge totals, all transaction classifications/refund months, excluded/archived wallets, transfer endpoint selection without duplicates, equal-length comparison, zero-filled daily/seven-day/month grouping, invalid/366-day ranges, leap dates and Unicode/formula-safe CSV. Calendar tests cover recorded/planned separation, month/year leap recovery, daily/weekly/custom rules, next dates, tombstones, inactive/paid/wallet filtering.
- `reports-ui.test.tsx`: actual rendered totals, exact chart disclosure, privacy removal/CSV disabling, invalid range, read-only calendar selection and Burmese labels with isolated fixtures.
- `receipts.test.tsx`: image type/signature/size/decode bounds, default-off consent, no API call/automatic use, editable reviewed text, clear and consent revocation. Local worker behavior is separately verified in Chromium.
- `phase6.spec.ts`: actual same-origin browser worker/core with both English/Myanmar packs, synthetic receipt pixels and recognized amount, no POST/external scan requests; install PNGs plus actual service-worker offline navigation to bilingual fallback. This is not a real-world Burmese OCR-quality benchmark. Prior E2E protection checks include both new private routes. No live finance write/provider inference is part of these tests.
- Authenticated reports/calendar/receipt UI checked at 320/375/390/430/768/1024/1440px without horizontal overflow. Account is empty; populated browser and slow-device memory/accuracy, full hosted two-user/concurrent writes and production readiness remain acceptance work. Exact outcomes are in PROJECT_STATUS.

## Comprehensive audit (2026-11-27–28)

Current counts: 188 unit/component + 147 integration tests pass (335 total), with four opt-in live tests skipped by default. Security-focused existing subset passes 185 tests; these overlap the full suite and must not be added to its total. Production build, eight Chromium E2E, lint/typecheck/peers, dependency audit and current-known-key-value source/client-asset scans were executed. Hosted read-only diagnostics cover all 19 application table/view resources and three snapshot/state RPCs as anonymous; this is not hosted two-user RLS proof.

New audit-only probes:

- `audit-financial-model.test.ts`: 100 seeded independent models / 10,000 entries reconcile per-wallet balances, transfer conservation, actual income/expense/adjustment classification and report/engine totals.
- `audit-ai-currency.test.ts`: **five passing reproductions of an unresolved defect**—JPY/SGD/CNY/INR/GBP can reach an MMK draft with a noncompliant provider. No confirmation/write occurs. These should be converted to rejection regressions when a separately authorized fix is implemented.
- `audit-ocr-cancellation.test.ts`: **one passing reproduction of unresolved cleanup limits**—cancellation rejects the task before a pending initializer supplies a terminable worker handle; cleanup only happens if it eventually resolves. This is not a claim that a real stuck worker was measured on a phone.
- Live Groq run: extraction English/Myanmar and chat passed, budget failed; the focused budget retry returned HTTP 429 / rate_limit_exceeded. Five requests total, synthetic data only, no financial writes. Do not report the live suite as green or retry around provider quotas. The test harness logs only non-2xx status and a tightly allowlisted error code, never provider body/prompt/secret values.
- Actual production UI: 8 authenticated empty-account routes × all 7 widths × light/dark = 112 overflow checks passed. System theme restored, no cloud setting saved, viewport override reset. Fresh navigation across Yangon midnight displayed the next local date. No populated hosted financial writes, native iOS/Android installation or general Burmese OCR accuracy were verified.

Full findings, exact outcomes, header gaps and remaining deployment gates are at the top of PROJECT_STATUS. Audit modified tests/docs/blank template only, not runtime app logic or applied SQL.
