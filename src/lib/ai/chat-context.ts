// Application knowledge, not user-provided instructions or model guesses.
export const appGuide = {
 purpose: 'Money MM records and plans personal finances in whole MMK. It does not connect to banks, move money or pay bills.',
 workflow: [
  'Wallets (/app/wallets): add Cash, bank or mobile wallets and their actual opening balances. Opening balances are not received income.',
  'Records (/app/records): record actual income and expenses with wallet, amount, category and date. A transfer moves money between your wallets, not income or spending. Refunds and balance adjustments have separate manual forms.',
  'Planning (/app/planning): set monthly budgets, earmark funds, create savings goals, bills and recurring rules. Plans/expected salary are not actual transactions. Recurring records and bill payments require confirmation; there is no automatic bank payment.',
  'Dashboard (/app): review current balances, protected funds, spendable money and daily allowance, derived from your saved records.',
  'Reports (/app/reports) and Calendar (/app/calendar): filter recorded activity, inspect charts/dates and export CSV. Calendar plans are not actual spending.',
  'AI (/app/ai): when enabled, Control with AI proposes transactions, savings transfers, edits/deletes, wallet changes and planning actions. Missing dates use today and missing wallets use the displayed default. Savings reduce spendable funds without being expenses. A setup notice means migration 006 is needed. Financial chat only answers questions; it cannot execute commands itself. Legacy Extract records and Budget proposal remain available. Review and explicitly confirm before any bookkeeping change. Receipt scanning reads images locally after consent; review text before sending it to AI.',
  'Settings (/app/settings): language, theme, profile and financial planning preferences. PWA installation is supported, but offline mode cannot edit/sync private records.',
 ],
};

export const factMeanings = {
 total: 'Current assets in wallets included in totals; not income or a bank-verified balance.',
 income: 'Actual recorded income this calendar month; excludes opening balances, transfers and expected salary.',
 expense: 'Actual recorded expenses less refunds this calendar month; may be negative after refunds.',
 spendable: 'Current included assets less protected funds, NOT remaining monthly budget. Negative means protection exceeds assets.',
 protected: 'Savings-wallet assets and active earmarked funds, deduplicated. A reservation is not an expense.',
 shortfall: 'Unbacked protected funds; positive means earmarks need backing, not money already spent.',
 todayExpense: 'Today’s actual recorded expenses less refunds, not necessarily the daily-planning consumption (which excludes protected/excluded-wallet effects).',
 dailyAllowance: 'App-calculated daily planning target over the configured horizon; not additional money. Do not recompute it using todayExpense.',
 remainingToday: 'App-calculated daily target remaining after eligible consumption. Negative means over the daily target, NOT over a monthly category budget.',
 budgetAllocated: 'Sum of current-month planned budgets; overall/category budgets may overlap. Not spent, not reserved, and not a balance.',
 expectedIncome: 'Monthly income estimate for planning ONLY, not proof of salary received or a future payment.',
};

export const burmeseTerms = {
 Wallets:'ပိုက်ဆံအိတ်',Cash:'ငွေသား',Bank:'ဘဏ်',Records:'ငွေဝင်ထွက်',Planning:'ကြိုတင်စီစဉ်မှု',Dashboard:'ပင်မစာမျက်နှာ',Reports:'အစီရင်ခံစာ',Calendar:'ပြက္ခဒိန်',Settings:'သတ်မှတ်ချက်များ',
 'opening balance':'စတင်လက်ကျန်',income:'ဝင်ငွေ',expense:'အသုံးစရိတ်',transfer:'လွှဲငွေမှတ်ရန်',refund:'ပြန်အမ်းငွေ',
 'protected funds':'သီးသန့်ဖယ်ထားငွေ','spendable funds':'လွတ်လပ်စွာသုံးနိုင်ငွေ','daily allowance':'တစ်နေ့တာ သုံးစွဲရန်လျာထားငွေ',
 budget:'အသုံးစရိတ်လျာထားချက်','savings goal':'ငွေစုရည်မှန်းချက်',bill:'ပေးချေရမယ့်ငွေ','recurring rule':'ပုံမှန်စာရင်း စည်းမျဉ်း',
 'AI extract':'စာရေးပြီး စာရင်းထည့်ရန်','AI chat':'ငွေကြေးဆွေးနွေးရန်','AI budget':'အသုံးစရိတ် ခွဲဝေခိုင်းရန်',
};
