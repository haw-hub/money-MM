import Link from 'next/link';
import {loadFinance} from '@/lib/services/finance';
import {PlanningWorkspace} from '@/components/finance/planning';
export default async function PlanningPage(){
 const data=await loadFinance();
 if(data.migrationRequired||data.planningRequired)return <main className="auth-panel card"><h1>Phase 4 database ပြင်ဆင်ရန် လိုအပ်ပါသည်</h1><p>Supabase SQL Editor တွင် <code>202611260004_planning.sql</code> ဖိုင်အသစ်ကို တစ်ကြိမ်သာ Run ပါ။ အရင် migration များကို ထပ်မလုပ်ပါနှင့်။</p><Link href="/app/planning" className="text-link">ပြန်စစ်ရန်</Link><p><Link href="/app">ပင်မစာမျက်နှာ</Link></p></main>;
 return <PlanningWorkspace {...data}/>;
}
