# Database Design

## Implemented Phase 2 schema

`supabase/migrations/202611260001_foundation.sql` creates `profiles` (auth user UUID primary key), `user_settings` (owner UUID primary key), `wallets`, and `categories` (generated UUID primary keys). `202611260002_profile.sql` adds atomic self-profile updates. The user has applied these migrations to Supabase; anonymous reads are denied.

Every table has ownership-aware RLS, explicit least-privilege grants, checks, timestamps and update triggers. Authenticated clients can read only their own records. They cannot modify onboarding completion, wallet opening balances or ownership. Category insert/update/delete is owner-scoped. Composite `(user_id,id)` unique keys on wallets/categories are ready for owner-safe foreign keys in the future ledger.

`handle_new_user` provisions a profile, settings and 21 default categories on Auth registration. `complete_onboarding` locks the caller's profile and atomically saves preferences, optional opening wallets and completion timestamp. Retries after completion are no-ops. Only the session's `auth.uid()` identifies the target; caller-supplied IDs are unused. Monthly estimates and opening balances remain separate. PostgreSQL checks and server Zod schemas both validate money. `update_own_profile` is atomic. `delete_own_account` deletes only the caller's auth row, cascading owned foundation records.

Functions with elevated privileges use an empty search path and explicit qualified names. Public/anonymous execution is revoked. Trigger functions cannot be invoked by clients. All mutations run in PostgreSQL transactions.

## Deferred schema

AI conversation/message/usage tables remain Phase 5. Phase 4 normalizes the planning entities as described below rather than duplicating monetary state across separate budget/reservation/goal/bill tables.

MMK stores whole kyat as bigint, capped at 1,000,000,000,000 per input. Wallets have immutable opening balances and no editable current-balance cache. Current balances are derived from opening funds plus the ledger. Money is transported as JSON decimal strings and aggregated with BigInt.

## Phase 3 schema

`202611260003_finance.sql` adds wallet versions, transactions, finance_requests, and a read-only `transfers` view. Transactions have composite owner-safe wallet/category/refund foreign keys, date/type/amount constraints, soft-deletion, versions, timestamps and indexes. `transfers` uses `security_invoker=true` to preserve underlying RLS. It filters the one atomic transfer row with both wallet endpoints.

Only SELECT is granted on the ledger; clients cannot directly INSERT/UPDATE/DELETE. The security-definer `finance_mutate(operation,payload,request_key)` derives identity from `auth.uid()`, locks the owner's profile to serialize financial writes, checks category/wallet ownership, validates refunds, and handles all ledger/wallet mutations transactionally. Opening funds are immutable. Archived wallets reject new entries. Wallet deletion is rejected for any history.

`finance_requests` stores a persistent `(user_id,request_key)` receipt, operation, payload and resulting entity UUID. Retries return the existing result; changed payloads conflict. Receipts survive entry deletion, preventing accidental recreation. No direct client grants exist. All user-owned tables have RLS, including internal receipts.

`finance_snapshot()` is a stable security-invoker SQL function returning one consistent per-user snapshot of wallets, nondeleted transactions and categories. It includes no other users and formats all money as strings. Account deletion cascades the ledger and receipts; this is covered by PostgreSQL tests. Snapshot loading currently retrieves the complete owned history to avoid row-limit truncation; server aggregate/pagination optimization is a future scale task.

## Phase 4 schema (incremental migration required)

`202611260004_planning.sql` adds:

- `planning_items`: typed budget/category items, reservations, saving goals, bills and recurring rules. Each has an owner, amount, business dates, active/archive status, version, notes, priority, timestamps and owner-safe category/wallet/funding references. Active budget month/category uniqueness prevents duplicate limits. Rule anchors and intervals are immutable after creation.
- `planning_funds`: one wallet-bound earmarked principal shared by any linked plans. Wallet balances remain exclusively derived from the actual ledger.
- `goal_contributions`: immutable signed allocation-change audit per pot and request key. These rows are not transactions or income/expense.
- `planning_occurrences`: permanent owner/item/date → actual transaction reference. A sentinel date `0001-01-01` identifies one-off bill/reservation payment, not its ledger date. Recurring entries use real scheduled dates. Soft-delete preserves these receipts. No second ledger source is created.
- `notification_reads`: owner/key acknowledgement receipts; notification content is deterministic and derived, not a stale duplicated table.
- `user_settings.spending_until`: optional inclusive custom planning end date. The mutation uses compare-and-swap on the previous value.

All new tables have forced owner SELECT RLS; authenticated clients have no direct write grants. `planning_mutate` uses the same per-profile row lock and durable request receipts as the core ledger, so planning and financial writes serialize together. It performs atomic template creation, funds/plan saves, confirmed payments/restores/recurrence, and reminder acknowledgement. Recurrence invokes the existing validated ledger service and marks generated rows `source=recurring`. Full failure rolls back ledger, occurrences, cursor and receipts.

`planning_snapshot()` combines the original ledger snapshot, plans, pots, allocation audit, occurrences, planning preferences and acknowledgements in one invoker statement with exact string amounts. A missing Phase 4 function falls back to Phase 3 reads only and displays an explicit setup notice; other errors never silently suppress planning protections. Current hosted availability is recorded in PROJECT_STATUS, not assumed from local SQL tests.

## Phase 5 schema

`202611270005_ai.sql` adds owner-scoped `ai_preferences`, `ai_usage`, `ai_drafts`, `ai_conversations` and `ai_messages`, plus private admin policy/global counter tables. Every owned table has forced RLS and SELECT-only grants; all mutation functions derive `auth.uid()`. Policy/global tables have RLS and no client grants. Credentials are never stored in these tables.

`ai_request_begin` locks the owner's profile, validates provider/summary consent, then locks the UTC global-day counter and checks clamped per-user/global caps before reserving a unique attempt UUID. `ai_request_finish` records safe outcomes and either a private unconfirmed draft or explicitly retained chat. Consent is checked again before storing history. No financial mutation happens during generation.

`ai_confirm` requires explicit confirmation, an owned/unexpired/unused draft and 1–20 validated items. It binds a persistent receipt to the exact edited batch, rejects duplicate JSON items, calls existing finance/planning services under the shared owner lock, and consumes the draft only after the whole batch succeeds. Transaction provenance adds `source=ai`. Applied proposal payloads are scrubbed; expired drafts are cleaned on later requests. Account deletion cascades personal AI data while preserving anonymous aggregate global-day counts.

## Command extension (006; local pending hosted application)

`202611290006_ai_commands.sql` extends the usage/draft task checks with `command` and adds an owned draft `discarded` flag. It adds authenticated `ai_discard_draft`, private `ai_command_revision`, and compatible state/finish/confirm wrappers; original implementations are private `*_before_commands` functions. `ai_state` advertises `command_version:1`. A command draft contains 1–5 exact actions plus sorted owner-only wallet/transaction/plan/fund versions and occurrence keys. Both finish and confirm compare the current revision. Confirmation requires exact immutable actions and a persistent `ai.command.confirm` receipt, then calls allowlisted existing mutations atomically. The special savings action creates a zero-opening destination only if needed and a single transfer; failed later actions roll back both. No new table, editable balance, service-role key or RLS relaxation is introduced. Apply once after 005, not by replaying setup; current hosted status is in PROJECT_STATUS.

## Phase 6: no schema change

Reports/calendar read the existing owner-scoped snapshot and compute exact read models without persisting redundant balances, reports or scheduled financial rows. Receipt images/OCR text are ephemeral browser memory, never new storage/database rows. Reviewed text may later produce a normal Phase 5 draft only after a separately consented AI request, then a normal explicit confirmation. All five existing migrations remain sufficient; do not rerun them.
