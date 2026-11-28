# Security

Trust boundaries are browser, Next.js server, Supabase, and consented AI provider. Server identity—not client `user_id`—authorizes every operation. RLS is defense in depth. Inputs and AI output use strict schemas; errors are sanitized; mutations use idempotency and CSRF-aware same-site sessions.

Secrets remain server-only and `.env.local` is ignored. Service-role and AI keys never use `NEXT_PUBLIC_`. The anonymous/publishable Supabase key is public by design; RLS and grants enforce ownership. No privileged key is required by Phase 2.

## Phase 2 controls

- Verify users server-side through `getUser()`, not unverified session cookies or client IDs. Refresh cookies through Proxy; use HTTP-only, SameSite=Lax and production Secure attributes.
- Restrict writes to the request's actual Host/Origin, validate strict Zod objects, reject unexpected identity fields, limit request bodies to 16 KiB, and return safe error codes.
- Auth endpoints have supplementary per-process rate limits; Supabase Auth's platform limits remain the distributed protection. In-memory counters are not a deployment-wide quota.
- Password registration/reset requires 12–128 characters. Email-confirmation and recovery use Supabase. Callbacks accept only the two internal destination paths.
- Protect every database table with RLS and explicit column/table grants. The database decides ownership even if a handler is bypassed. Definer functions have empty search paths and no user-ID argument.
- Account-deletion UI requires typed `DELETE`, warns about irreversible cascading deletion, and the API reauthenticates the current password. The narrowly scoped database RPC is also callable by the authenticated owner directly, using the verified Supabase session as authorization. It cannot delete a different user. Google users can first set a password through recovery.
- Profile and opening wallet writes are atomic; repeat onboarding cannot duplicate funds.
- Private pages/API responses use no-store. SW v2 evicts the old root-page cache and precaches only the public offline page and icon. Financial/auth responses, including RSC requests, are never cached by it.

PGlite tests execute real PostgreSQL application policies, grants, functions and transactions, with the platform `auth.users`, `auth.uid()` and roles emulated. This does not verify Supabase's hosted Auth/email/refresh/revocation infrastructure. Hosted two-user security tests remain a release gate when credentials are supplied. No production-readiness claim is made.

Phase 6 deliberately avoids receipt uploads: opt-in OCR runs on decoded canvas pixels in a local browser worker. No image-storage bucket or upload endpoint is introduced. See the Phase 6 controls below.

## Phase 3 finance controls

Authenticated users have only SELECT access on transactions and the invoker transfer view. Receipt tables have no direct client grants. A narrow definer RPC enforces session identity and composite owner-safe foreign keys. Every write locks the caller's profile, so parallel requests for the same owner serialize. The operation and JSON payload are bound to a persistent UUID request key; changed retries are rejected. Versions prevent lost edits. Transfers commit as one row, refunds are capped against a live original expense, and failed calls roll back their entire mutation/receipt.

Money fields are exact whole-MMK strings, checked by both Zod and PostgreSQL; totals use BigInt. Opening balances cannot be edited, and historical wallets cannot be deleted. Soft-delete tombstones preserve audit references and prevent idempotent retries from resurrecting money. Account deletion cascades these records.

CSV export quotes all fields and prefixes spreadsheet formula initiators to mitigate formula injection. React escapes descriptions/notes. The browser never receives other users' rows or a privileged key. UI confirmation is required before deletion, and network-uncertain forms freeze until an exact retry or reload. Tests use isolated local PostgreSQL and mocked HTTP, rather than injecting fictional records into the user's live account. Real multi-session hosted contention and authenticated cross-user tests remain separate acceptance work.

## Phase 4 planning controls

The same identity-derived owner lock and request receipts protect plans, funding changes, atomic budget templates, payments, recurrence and reminder reads. New tables have owner-only SELECT RLS and no client write grants. Composite references reject cross-owner wallet/category/pot/entry links. Changed versions and planning-period CAS reject stale tabs. Payment/recurrence occurrence receipts survive deletion; explicit restore uses the original row ID. Rule execution requires confirmation and caps catchup at 100 records per request. No cron credential, service role, automatic bank transfer, email/SMS/push provider or paid job is added.

Planning forms validate strictly, escape user data, show confirmation for ledger-generating actions, and freeze ambiguous submissions until an identical-key retry or reload. Missing migration setup never reports success or substitutes demo financial data. The actual snapshot and UI require server authentication. Local tests emulate Supabase identities; true hosted cross-user/concurrent-session tests remain a release requirement.

## Phase 5 AI controls

Fixed HTTPS provider endpoints, server-only keys, operator-confirmed free-tier configuration, strict JSON contracts, ten-second attempt timeouts and capped response sizes prevent arbitrary endpoint/tool/SQL execution. Real finance calls to Gemini are policy-blocked under its current unpaid personal-data restrictions; no consent flag overrides that block. Groq requires its own eligibility/region/free-quota/data-control review. No paid tier, Ollama or billing action is used.

Provider, summary and retention consents default off. Sensitive-input heuristics reject common identifiers/credentials; label redaction and bounded deterministic summaries avoid sending the full ledger/profile. This is not a complete PII scrubber. Provider output remains untrusted: ownership/type/date/amount/duplicate checks and explicit editable confirmation precede any financial write. Qualitative chat is labeled fallible; numeric facts are rendered by code. History is not automatically forwarded to providers.

Chat-quality remediation adds exact allowlisted inline fact interpolation and exports the no-digit constraint in the provider JSON Schema; malformed references still fail server validation. Optional recent context requires a separate per-request opt-in (four displayed excerpts, 400 characters each, user/assistant roles only). It is sensitive-input checked before quota/contact and passed as untrusted JSON data, never privileged messages or fresh financial truth. No saved history is implicitly fetched; retention is independent. Reviewed local app-help answers need no cloud disclosure/consent/quota and are not persisted. This exception is narrow product guidance, not a bypass for private financial inference or confirmation.

Persistent database quotas serialize owner/global reservations before each outbound attempt, including retries/failures. Clients cannot change policy/counters; limits are capped by database policy even when direct RPC callers supply larger values. Confirmation uses the existing owner lock, atomic batch service and exact durable receipts. Network uncertainty freezes financial edits; a successful commit does not depend on later usage reads. Usage logs contain no prompt text. Private proposals expire; optional conversation retention and explicit deletion are separately disclosed. Hosted/live provider tests are never claimed from mocks.

## Phase 6 controls

Reports/calendar reuse server-verified owned snapshots/RLS and private no-store routes. Exact BigInt aggregation is distinct from chart coordinates. Filtered exports run locally, quote all cells and neutralize spreadsheet formula prefixes; exports contain sensitive data and need secure user storage. Privacy masking removes chart/exact-data content and disables CSV.

Local receipt consent defaults off and is not persisted. Validate allowed MIME plus magic bytes, 8 MiB input and decoded 20MP limit; re-render/downscale pixels before recognition so EXIF/location and filenames never reach OCR/cloud. Only self-hosted lockfile-installed worker/core/language assets are requested; no external CDN or OCR service. Worker and canvas are released on completion/cancel/unmount; images/text are memory-only, not stored in localStorage/IndexedDB or uploaded. Explicit reviewed-text use does not call AI. The existing privacy heuristic/provider consent/quota gate still runs before any cloud text request, then editable explicit confirmation before ledger writes. Heuristics do not guarantee PII removal; human review is required.

PWA v4 precaches only public offline/icon resources, keeps private navigations network-only with a nonfinancial offline fallback, and does not intercept/cache private API/RSC or OCR data. New worker activation is user-controlled, never an automatic reload of unsaved forms. No offline financial write/replay queue exists. React auth cache is request-render-scoped, not persistent or cross-user.

## Audit remediation and remaining caveats (2026-11-28)

The original audit reported two implementation defects; the subsequent user-authorized remediation fixes them. MMK extraction now rejects foreign currency codes/names/symbols before quota/provider dispatch. OCR owns the native self-hosted worker immediately and terminates it on cancel/timeout/error/completion, including stalled initialization; decoded pixels are encoded locally as PNG bytes, never uploaded. Ten worker regressions plus actual Chromium scanner/cancellation tests cover this lifecycle. The adapter follows the pinned Tesseract v7 job protocol and must be reverified on upgrades. This does not establish real-device memory or general Burmese OCR quality.

Document responses now enforce fresh per-request script nonces, same-origin connections/workers, WASM compilation support, object/base/form restrictions and frame-ancestors none; X-Frame-Options DENY/nosniff/referrer headers also cover public assets. Nonce is forwarded to Next.js rendering and next-themes. Production JS eval/un-nonced inline scripts are blocked; dynamic inline styles remain allowed for charts/progress/theme compatibility. Development adds JS eval/websocket allowances only. Root/preview render per request rather than shared static HTML. Chromium verifies fresh nonce headers, blocked injected inline code, working theme/locale hydration and local OCR/WASM. No external browser Supabase/AI origin is needed: their calls remain server-side.

Current in-memory supplementary limiters are not distributed protection and several metadata endpoints rely on platform limits; owner RLS is not an availability/rate-abuse guarantee. Privacy/currency text heuristics are not complete language/PII detection. Earlier known-key-value scans found no exposure in then-trackable source/client assets, not proof about unknown secrets or repository history. Hosted owner isolation/concurrency, SMTP, backups/restore and scale acceptance remain open. No penetration-test certification, full WCAG compliance or production readiness is claimed.
