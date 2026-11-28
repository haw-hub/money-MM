// High-confidence FAQ only. Account questions and ambiguous follow-ups still go
// through the consented assistant; no keyword guess may replace their answer.
const questions=[
 'tell me this app and how to use this app','tell me about this app','how do i use this app','how to use this app',
 'what can this app do','what is money mm','how to use money mm','how do i use money mm',
 'ဒီအက်ပ်ကို ဘယ်လိုသုံးရမလဲ','ဒီ app ကို ဘယ်လိုသုံးရမလဲ','Money MM ကို ဘယ်လိုသုံးရမလဲ',
 'ဒီအက်ပ်ရဲ့ လုပ်ဆောင်ချက်တွေနဲ့ အသုံးပြုနည်းကို ပြောပြပါ',
];
const normalized=(text:string)=>text.normalize('NFC').toLowerCase().replace(/[?.!။]+$/u,'').replace(/\s/g,'');
const known=new Set(questions.map(normalized));
export function appHelp(text:string,language:'my'|'en'){
 if(!known.has(normalized(text.trim())))return null;
 return language==='my'?`Money MM က ကိုယ့်ငွေဝင်ငွေထွက်ကို မှတ်ပြီး နေ့စဉ်အသုံးစရိတ် စီမံဖို့ အက်ပ်ပါ။ ဘဏ်နဲ့ တိုက်ရိုက်မချိတ်ထားသလို ငွေတကယ်လွှဲပေးတာ၊ ငွေပေးချေပေးတာမျိုးလည်း မလုပ်ပါဘူး။

• ပိုက်ဆံအိတ် (/app/wallets) — ငွေသား၊ ဘဏ်၊ မိုဘိုင်းပိုက်ဆံအိတ်တွေ ထည့်ပါ။ အခုလက်ရှိရှိတဲ့ငွေကို စတင်လက်ကျန်အဖြစ် ထည့်ပါ။ ဒါကို ဒီလဝင်ငွေလို့ မတွက်ပါဘူး။
• ငွေဝင်ထွက် (/app/records) — တကယ်ရတဲ့ဝင်ငွေနဲ့ သုံးထားတဲ့ငွေကို ပိုက်ဆံအိတ်၊ ပမာဏ၊ အမျိုးအစား၊ ရက်စွဲနဲ့ မှတ်ပါ။ ကိုယ့်ပိုက်ဆံအိတ်အချင်းချင်း ရွှေ့တာဆိုရင် “လွှဲငွေမှတ်ရန်” ကို ရွေးပါ။ အဲဒါကို အသုံးစရိတ်လို့ မတွက်ပါဘူး။
• ကြိုတင်စီစဉ်မှု (/app/planning) — လစဉ်အသုံးစရိတ်လျာထားချက်၊ ငွေစုရည်မှန်းချက်နဲ့ ပေးချေရမယ့်ငွေတွေ သတ်မှတ်နိုင်ပါတယ်။ သတ်မှတ်ရုံနဲ့ ငွေသုံးပြီးသား မဖြစ်ပါဘူး။
• ပင်မစာမျက်နှာ (/app) — လက်ကျန်၊ သီးသန့်ဖယ်ထားငွေ၊ လွတ်လပ်စွာသုံးနိုင်ငွေနဲ့ ဒီနေ့ ထပ်သုံးနိုင်သေးတဲ့ငွေကို ကြည့်ပါ။ မရသေးတဲ့ ခန့်မှန်းဝင်ငွေကို သုံးနိုင်ငွေထဲ ထည့်မတွက်ပါဘူး။
• အစီရင်ခံစာ (/app/reports) နဲ့ ပြက္ခဒိန် (/app/calendar) — ရက်အလိုက် စာရင်းပြန်ကြည့်နိုင်ပါတယ်။ အစီရင်ခံစာကနေ CSV ထုတ်နိုင်ပါတယ်။
• AI (/app/ai) — “AI ကို လုပ်ခိုင်းရန်” ဖွင့်ထားရင် ပမာဏရေးပြီး စားသောက်စရိတ် မှတ်ခိုင်းတာ၊ စုငွေဖယ်ခိုင်းတာတွေ လုပ်နိုင်ပါတယ်။ ရက်မပြောရင် ဒီနေ့၊ ပိုက်ဆံအိတ်မပြောရင် ရွေးထားတဲ့ အဓိကပိုက်ဆံအိတ်ကို သုံးပါမယ်။ ပြင်တာ၊ ဖျက်တာကိုလည်း လုပ်ခိုင်းနိုင်ပြီး မူကြမ်းကို အတည်ပြုသိမ်းမှသာ စာရင်းပြောင်းပါမယ်။ စုငွေဖယ်တာကို အသုံးစရိတ်မတွက်ပါဘူး။ ဒီလုပ်ဆောင်ချက်မှာ migration လိုတယ်လို့ ပြရင် အရင်ထည့်ပေးဖို့ လိုပါတယ်။ မေးခွန်းမေးချင်ရင် “ငွေကြေးဆွေးနွေးရန်” ကို ရွေးပါ။ ပြေစာဖတ်တာက သီးခြားခွင့်ပြုမှ လုပ်ပါမယ်။

စသုံးဖို့ ပိုက်ဆံအိတ်နဲ့ စတင်လက်ကျန်ကို စစ်ပြီး ဒီနေ့ရတဲ့ငွေ၊ သုံးတဲ့ငွေကို မှတ်လိုက်ပါ။ နောက်မှ လျာထားချက်နဲ့ ငွေစုရည်မှန်းချက်တွေ သတ်မှတ်နိုင်ပါတယ်။`:
 `Money MM records and plans your personal finances in MMK. It does not connect to your bank, send money or pay bills.

• Wallets (/app/wallets): add your cash, bank and mobile wallets with their actual opening balances. Opening funds are not income received this month.
• Records (/app/records): enter actual income and expenses with wallet, amount, category and date. Use Transfer for movements between your own wallets; these are not expenses.
• Planning (/app/planning): set monthly budgets, savings goals, bills and recurring rules. A plan is not a completed transaction.
• Dashboard (/app): review balances, protected funds, spendable money and today’s remaining allowance. Expected income is not added to spendable funds.
• Reports (/app/reports) and Calendar (/app/calendar): review dated activity and plans. Export CSV from Reports.
• AI (/app/ai): when Control with AI is enabled, say “food 5000” or “save 100000 MMK”, or request edits/deletes. Missing dates use today and missing wallets use the displayed default. Savings are transfers, not expenses. Review and explicitly confirm each proposal; discard to cancel unsaved changes. A migration notice means app commands need setup first. Financial chat answers questions; legacy Extract records and Budget proposal remain available. Receipt scanning needs separate consent.

Start by checking your wallets/opening funds, then record today’s actual income and spending. Add budgets and goals when ready.`;
}
