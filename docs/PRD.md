# Money MM Product Requirements

Money MM is a mobile-first, bilingual personal-finance PWA for Myanmar. It must answer balance, income, expense, protected-fund, safe-to-spend, budget, goal, and upcoming-obligation questions using deterministic calculations over authenticated records.

## Product principles

- MMK and Asia/Yangon are defaults; English and Myanmar Unicode are first-class.
- Core finance workflows remain available when AI is absent.
- Opening balances, transfers, reservations, and goal allocations are not income or expenses.
- AI proposes and explains; a human confirms every write.
- Preview data is visibly labeled and is never represented as a user's records.

## Beta acceptance

Personal beta requires authentication, isolated persistent records, wallets, transactions, atomic transfers, budgets, reservations, goals, bills, tested calculations, responsive bilingual UI, secure RLS, successful build and documented deployment. Phases 1–4 implement these foundations. Phase 5 implements bilingual AI extraction/explicit confirmation, qualitative chat with code-rendered monetary facts, budget proposals, independent privacy choices and persistent quotas. All five hosted migrations and unconfigured authenticated AI state/UI are verified; credentials/live quality and deliberate hosted writes/cross-user/concurrent-session acceptance remain separate gates. Gemini personal-finance use is blocked under current unpaid terms; only an operator-verified eligible free-tier candidate may be enabled. Do not describe the app as production-ready.

Phase 6 implements exact reports/comparisons, responsive chart readouts, selected-period/wallet CSV, actual-vs-planned calendar, separate-consent local receipt OCR, lazy/memoized request-scoped performance improvements and install/update/offline PWA refinements. Dashboard design is preserved. OCR does not upload/store images or automatically send recognized text to AI; every financial write still requires confirmation. Full offline finance/sync, broad real-world Burmese OCR accuracy and production deployment remain outside this phase.
