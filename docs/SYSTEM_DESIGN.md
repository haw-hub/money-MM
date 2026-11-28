# System Design

Money MM is a modular Next.js monolith: App Router presentation → authenticated Route Handlers/application services → pure finance domain → user-scoped Supabase clients → PostgreSQL with RLS. AI routes call provider adapters with minimal verified summaries and validate structured output before returning a confirmation preview. Providers never receive database credentials or write records.

## Persistent account shell and navigation (2026-11-29)

`/app/layout.tsx` verifies the account then mounts one client AppShell outside child page/loading/error boundaries. Desktop eight-link sidebar and mobile four core links plus a native More dialog persist across transitions, including Planning/AI. Optional language/name metadata streams separately from full financial snapshots. Route-specific skeletons replace repeated account-opening screens, and built-in Link partial prefetch/pending feedback is retained without eager full-data prefetches. Every protected page still awaits its authorized loader; chrome is not authorization.

Request-scoped React memoization shares profile/settings and finance reads within one server render only. Settings no longer queries unused wallets; AI state loads concurrently with finance after Auth; Home chart code is dynamically imported rather than eagerly included in Records/Wallets. Proxy refreshes/verifies via SDK getClaims while page/API getUser remains. Private responses remain dynamic/no-store, with no cross-request financial cache or offline private-data persistence. Hosted cold-start/network latency and full-history scaling are not eliminated or benchmarked by these local changes.

## Boundaries

- `components/`: presentation only.
- `lib/finance/`: integer-money, timezone-aware pure functions.
- `lib/services/`: use cases, ownership checks, idempotency.
- `lib/supabase/`: browser/server clients; cookie sessions in Phase 2.
- `lib/ai/`: providers, schemas, redaction, limits.
- `app/api/`: authentication, validation, orchestration, safe responses.

## Phase 2 request flow

`/` redirects to `/app`. `/preview` retains the isolated, visibly labeled Phase 1 fixtures. `/login`, `/register`, `/forgot-password`, and `/reset-password` render bilingual forms. An unconfigured installation shows a setup state and never pretends to authenticate. `/app` and `/app/settings` reverify the user on the server; `/onboarding` does the same and prevents repeated onboarding.

`@supabase/ssr` uses HTTP-only SameSite=Lax cookies. Next.js 16 `src/proxy.ts` refreshes sessions; application services and protected handlers independently call `auth.getUser()`. The proxy is not the authorization boundary. No browser Supabase client or service-role key is needed. Auth writes run through same-origin JSON endpoints. `/auth/callback` exchanges PKCE codes or validates supported email token hashes and allows only local account/reset destinations.

Private routes are explicitly dynamic. Removed the scaffold's Cache Components/partial-prefetch options to keep session rendering straightforward. Auth/account/API responses are private/no-store. Service-worker v2 caches only the offline document and icon, evicts legacy Money MM caches, and never persists navigations or API responses.

Registration provisions defaults through a database trigger. Onboarding and profile updates call narrowly scoped PostgreSQL functions that derive the caller from `auth.uid()`. No income or expense ledger is created during onboarding.

## Phase 3 finance flow

`/app`, `/app/records` and `/app/wallets` use `loadFinance()` to verify the session/onboarding, request a consistent `finance_snapshot()` and validate its shape. The independent BigInt engine derives balances and actual period totals. No demo module is imported by these routes. `/preview` remains an explicitly labeled design fixture.

Confirmation form → same-origin `/api/finance` → `getUser()` → strict Zod operation schema → owner-locked `finance_mutate` RPC → atomic commit → server refresh. All current balance values derive from opening funds plus nondeleted ledger rows. No optimistic financial arithmetic is performed in React.

Persistent per-user request keys prevent duplicate writes; row versions reject stale edits. An uncertain network response freezes the submitted form and offers an identical-key/body retry. A transfer is one row with both endpoints and cannot have one committed leg. Snapshot reads use one MVCC-consistent SQL statement. Read-only `transfers` is an invoker view preserving RLS. Official rationale: [PostgreSQL row locking](https://www.postgresql.org/docs/15/explicit-locking.html), [invoker views](https://www.postgresql.org/docs/15/sql-createview.html).

Records support local search, wallet/category/type/date filters, sorting, 20-row pages, date groups and CSV export. The full owned ledger is fetched without silent PostgREST row truncation via the JSON snapshot; server aggregate/pagination optimization remains a scaling task. Charts use actual category/week data and accessible exact-value text.

## Phase 4 planning flow

`/app/planning` uses the same verified account service with `planning_snapshot()`. `lib/finance/planning.ts` composes the pure ledger engine with normalized shared funding, actual budget/goal/bill status, daily counterfactual reconstruction and stable in-app reminders. The real dashboard consumes this same summary and shows budget/reminder links. Missing migration 004 permits legacy ledger reads with a visible setup notice; permission/network/schema-validation errors fail closed rather than reporting zero protected funds.

Native confirmation form → `/api/planning` → verified user / strict schema / rate limit → `planning_mutate` → owner lock shared with finance writes → atomic validated ledger invocation, immutable occurrence/audit receipts and cursor → refresh. Read rendering never generates transactions. Reopened pages surface overdue rule suggestions; user confirmation runs up to 100 due occurrences. No paid or background scheduler is required, and nothing marks expected salary received automatically. Notifications are read-time derived facts with persistent acknowledgements, not push/email delivery.

## Phase 5 request boundaries

`/app/ai` → same-origin `/api/ai` → verified account → privacy/consent/context minimization → persistent quota reservation → configured eligible cloud adapter → strict response validation/name resolution → private unconfirmed draft or read-only chat. A separate human confirmation request → atomic `ai_confirm` → existing ledger/planning mutation services. The provider never sees credentials/session IDs or receives a tool that can save records.

Provider transport, privacy normalization, schema/domain resolution, deterministic preview calculations and orchestration are separate modules under `lib/ai` and `lib/services/ai.ts`. Gemini compatibility is implemented but real financial calls are policy-blocked; Groq is the configurable free-tier candidate after operator verification. Model IDs and eligibility flags are not invented. History is optional, owner-scoped and not automatically forwarded. Every actual retry reserves another quota slot; maximum two attempts. No cron, paid fallback, streaming claim or unattended AI financial write exists.

## Phase 6 read models and local OCR

Protected report/calendar pages call the same validated owned snapshot service. Pure `lib/finance/reports.ts` aggregates exact selected-range values/comparisons and calendar events, while client presentation memoizes derivations and lazy-loads chart coordinates. Exact accessible data and CSV remain integer strings. Calendar planned events are read models, never a second ledger or automatic scheduler. No additional SQL/data store is introduced; fetching the full owned history remains a documented scaling limit.

Receipt file → explicit local consent → MIME/signature/size validation → bounded decoded canvas pixels → lazy same-origin Tesseract web worker → editable unsaved text → explicit use in composer. This pipeline has no server image upload or cloud OCR. Only a later explicit AI request passes reviewed text through existing server privacy/consent/quota controls; later financial confirmation is unchanged. Workers and images are ephemeral; model disk caching is disabled. Public OCR assets are generated from lockfile dependencies during dev/build, not external runtime CDNs. [Tesseract local worker configuration](https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md), [worker API](https://github.com/naptha/tesseract.js/blob/master/docs/api.md).

React `cache(requireUser)` deduplicates repeated verified Auth reads only within a server render; no global authenticated-data cache is added. PWA v3 waits for manual update activation, never forces reload, and precaches only public offline/icons. Offline financial writes/replay and full ledger caching are intentionally absent.
