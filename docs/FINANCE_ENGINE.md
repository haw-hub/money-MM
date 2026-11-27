# Finance Engine Specification

All authoritative calculations in `src/lib/finance/engine.ts` use exact BigInt arithmetic and JSON integer strings. Inputs are capped at 1,000,000,000,000 whole MMK; totals remain exact above JavaScript's safe-integer range. Charts alone use approximate coordinates; tooltip and displayed values retain exact strings.

- Wallet = opening + income + incoming transfers + refunds − expenses − outgoing transfers ± adjustments.
- Monthly income excludes opening balance, transfer, adjustment, and expense-reversal refund.
- Monthly expense excludes transfer, reservation, goal allocation, and opening balance; applicable refunds reduce expense.
- Total balance includes wallets marked `include_in_total`, including archived wallets. Archive never removes assets. Transfers into excluded wallets change included balance while conserving all-wallet assets.
- Spendable = included total minus positive dedicated savings-wallet balances and unique active liquid-wallet earmarks. Negative savings balances remain debts. One funding ID shared by goal/reservation/bill is deducted once; conflicting duplicates fail. Allocations in a dedicated savings wallet are not deducted again. Phase 4 persists these shared pots; earmarks are not new assets.
- Net monthly expense includes refunds in the refund's recorded month; a prior-month refund can make current expenses negative. Refunds never increase income. Categories and weekly totals use this same classification.

## Dates and daily planning

`occurred_on` is an explicit local business date. The default/current date uses the user's IANA timezone via `localDate(now, timezone)`. Historical entered dates remain stable when preferences change. Future actual transactions and dates before 1900 are rejected. Expected salary is never added to received income.

The horizon ends before the next scheduled salary date, or at month-end inclusive when no schedule exists (including irregular income). Salary today uses next month; days 29–31 clamp to month-end. Phase 4 adds an optional saved final spending date (inclusive); expired custom periods fall back to salary/month-end. Clearing the date restores this default. No expected income is credited.

Reconstruct spendable funds with today's expenses/refunds removed, using the same current income, transfers, adjustments and planning preferences. Recalculate protected savings and linked bill/reservation releases for that counterfactual. `consumption = reconstructed spendable - current spendable`; `allowance = floor((current spendable + consumption) / days)`; `remaining today = allowance - consumption`. Actual today spending is displayed separately and includes all wallets. This corrects the Phase 3 edge case that deducted spending from excluded/dedicated-savings wallets a second time. Paid earmarked bills do not consume the free-spending allowance twice; savings overdrafts consume only their liquid excess. Recalculate after refresh/write and on reopening on a new local day. There is no background midnight job. Negative values stay visible. Zero/negative supplied days use one day. Integer rounding is conservatively down, including negative amounts. This is a live estimate, not a frozen midnight allowance.

## Phase 4 planning invariants

- Budgets are limits, never additional deductions or expenses. Current-period category/overall actuals use net expense/refund amounts. Previous-month comparison uses that month's actual records. Overall and category budgets are not summed together. Category totals above expected income warn, but do not modify records. Fixed amounts and a customizable 50/30/20 template use whole integer percentages; floor rounding leaves a visible unallocated remainder. Templates commit atomically and reject existing month/category conflicts. Zero-based allocation is manual; automatic rollover is not implemented.
- `planning_funds` stores earmarked principal, not wallet balances. Multiple plans can reference one pot. Contribution/withdrawal audit entries are signed principal changes, never cash ledger entries. Inactive plans release protection unless another active plan uses the pot.
- Bill/reservation payment creates one linked expense. Effective pot amount is `max(0, principal - sum(active linked expenses - refunds))`. Each payment consumes its pot once even when shared with a goal. Edits, refunds and soft-deletion recompute this effect. Deletion leaves a permanent occurrence: repeated payment cannot recreate it. Explicit restore revives the same original transaction ID.
- Pot principal can exceed remaining wallet assets after spending or over-allocation. Goal **funded** progress is backed by positive actual wallet balances; distinct active pots receive backing in deterministic UUID order, and shared references reuse backing. Unbacked earmarks are surfaced as funding shortfall, including earmarks in dedicated savings wallets. Goal targets never manufacture money. Shared goals' figures must not be summed as independent assets.
- Goal required monthly allocation is ceiling(remaining target / calendar months including the target month), with a one-month minimum. Completion estimates extrapolate the last 30 local days' signed allocation changes; absent/negative pace or an unreasonably distant projection yields no estimate. These are estimates, not promised income/returns.
- Recurring rules are suggestions until explicit confirmation. Daily, weekly, monthly (original-day clamp), yearly (leap-day clamp/recovery), and custom 1–3660-day intervals catch up through today only, at most 100 occurrences per run. A permanent `(owner,rule,date)` occurrence key and owner lock prevent repeats even after a transaction is deleted. Anchor/frequency/interval cannot change in place; pause/create a new rule for a new schedule. Amount/category/wallet edits affect only future occurrences. No unattended scheduler or automatic salary receipt exists.
- In-app reminders derive from current facts: 80%/over-budget, due/overdue bills and reservations, due recurrence, complete goals and funding shortfalls. Stable owner-scoped read receipts dismiss them without changing financial records. There is no email, SMS or push delivery.

## Ledger mutations

`finance_mutate` serializes per-owner writes, validates ownership, enforces optimistic versions and persistent idempotency receipts. Edits replace rows; soft-deletes remove calculation effects. Retrying an old creation cannot duplicate or resurrect a deleted record.

A transfer is one atomic row with both wallets; `transfers` is a read-only invoker view, not a duplicate money source. Refunds cannot exceed their linked expense; originals with active refunds cannot be edited/deleted until the refunds are removed. Opening balances are immutable. Wallets with any historical rows cannot be deleted.

Tests cover zero days, missing schedules, edits/deletes, refunds, leap years, Yangon UTC+06:30 month boundaries, huge exact totals, double-count prevention, overspending, idempotency/stale requests and failed transfers. SQL integration tests feed actual PostgreSQL snapshots into this engine.

## Phase 6 reports/calendar

`reports.ts` uses integer strings/BigInt and stable business dates. Inclusive filters span at most 366 days; seven-day buckets start at the selected from-date. Income is actual income only; gross expenses minus refunds yield net expenses, including negative refund months. Net is income minus net expenses, not total wallet-balance change; transfers/adjustments have separate volume/delta fields and allocations/opening balances are absent. An endpoint-selected transfer appears once in that wallet's report; all-wallet reporting includes excluded/archived wallets. Previous comparisons use the immediately preceding equal-length interval, with absolute differences rather than fabricated zero-denominator percentages. CSV preserves selected actual records, exact integers and Unicode.

Calendar groups actual records separately from planned active obligations/goals/rules. Planned figures never enter income/spending totals. Recurrence uses original month/year anchors with clamping/leap recovery, next-date gating and permanent occurrence keys. Already recorded bill/reservation payments are not offered as new planned payments. Calendar is read-only; it is not a scheduler or financial forecast.
