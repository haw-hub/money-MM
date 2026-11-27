import Link from "next/link";
import {loadFinance} from "@/lib/services/finance";
import {FinanceWorkspace} from "./workspace";
export async function FinancePage({tab="home",wallet=""}:{tab?:"home"|"records"|"wallets";wallet?:string}){
  const data=await loadFinance();
  if(data.migrationRequired)return <main className="auth-panel card"><h1>Phase 3 database ပြင်ဆင်ရန် လိုအပ်နေပါသည်</h1><p className="account-muted">Supabase SQL Editor မှာ <code>202611260003_finance.sql</code> migration ဖိုင်အသစ်တစ်ခုတည်းကို Run လုပ်ပါ။ Phase 2 setup ကို ထပ်မလုပ်ပါနှင့်။</p><Link className="text-link" href="/app">ပြန်စစ်ရန်</Link><p><Link className="text-link" href="/app/settings">Profile</Link></p></main>;
  return <FinanceWorkspace key={`${tab}:${wallet}`} {...data} tab={tab} initialWallet={wallet}/>;
}
