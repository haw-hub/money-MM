import Link from 'next/link';
import {requireUser} from '@/lib/auth/session';
import {loadFinance} from '@/lib/services/finance';
import {aiState} from '@/lib/services/ai';
import {AIWorkspace} from '@/components/ai/workspace';
export default async function AIPage(){
 const finance=await loadFinance();if(finance.migrationRequired)return <main className="auth-panel card"><h1>Finance migration လိုအပ်ပါသည်</h1><Link href="/app">ပင်မစာမျက်နှာ</Link></main>;
 const {supabase}=await requireUser();
 let state;
 try{state=await aiState(supabase);}catch(error){if(!(error instanceof Error)||error.message!=='AI_MIGRATION_REQUIRED')throw new Error('AI settings could not be loaded');return <main className="auth-panel card"><h1>Phase 5 AI database ပြင်ဆင်ရန် လိုအပ်ပါသည်</h1><p>Supabase SQL Editor မှာ <code>202611270005_ai.sql</code> ဖိုင်အသစ်တစ်ခုတည်းကို တစ်ကြိမ် Run ပေးပါ။ ယခင် migration များ ထပ်မလုပ်ပါနှင့်။</p><p>Provider key/model မရှိလျှင် AI မခေါ်ပါ။ ပုံမှန် ငွေစာရင်းများကို ဆက်သုံးနိုင်ပါသည်။</p><Link href="/app">ပင်မစာမျက်နှာ</Link></main>;}
 return <AIWorkspace state={state} snapshot={finance.snapshot} today={finance.today} language={finance.language}/>;
}
