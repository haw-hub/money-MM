// Audit reproductions of an UNRESOLVED gap, not assertions that this is safe.
import {it,expect,vi,afterEach} from 'vitest';
import type {SupabaseClient} from '@supabase/supabase-js';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/ai/providers',async(importOriginal)=>{
 const original=await importOriginal<typeof import('@/lib/ai/providers')>();
 return {...original,configuredProviders:()=>['groq'],createProvider:()=>({name:'groq',model:'audit-fixture',generate:async()=>({needs_clarification:false,question:'',transactions:[{kind:'expense',amount:'5000',currency:'MMK',wallet:'Cash',destination:null,category:'Food',description:'Lunch',date:'2026-11-27'}]})})};
});
import {runAI} from '@/lib/services/ai';
import {planningSummary,type PlanningSnapshot} from '@/lib/finance/planning';
afterEach(()=>vi.unstubAllEnvs());
it.each(['JPY','SGD','CNY','INR','GBP'])('AUDIT-F01: %s can be mislabelled MMK by a noncompliant provider',async(currency)=>{
 vi.stubEnv('AI_PROVIDER','groq');vi.stubEnv('AI_FALLBACK_PROVIDER','none');
 const snapshot:PlanningSnapshot={wallets:[{id:'10000000-0000-4000-8000-000000000001',name:'Cash',type:'cash',currency:'MMK',opening_balance:'0',include_in_total:true,archived:false,color:'#7567F8',version:1}],categories:[{id:'10000000-0000-4000-8000-000000000002',name:'Food',type:'expense'}],transactions:[],plans:[],funds:[],occurrences:[],reads:[]};
 const rpc=vi.fn(async(name:string)=>name==='ai_state'?{error:null,data:{preferences:{allow_groq:true,allow_gemini:false,share_summary:false,save_history:false},used:0,limit:20,conversations:[]}}:{error:null,data:'10000000-0000-4000-8000-000000000003'});
 const result=await runAI({rpc} as unknown as SupabaseClient,{task:'extract',text:`today Cash Food lunch 5000 ${currency}`,language:'en',request_key:'10000000-0000-4000-8000-000000000004',conversation:null},snapshot,planningSummary(snapshot,'2026-11-27'),'2026-11-27');
 expect(result).toMatchObject({kind:'extract',items:[{amount:'5000'}]});
 expect(rpc.mock.calls.map(c=>c[0])).toContain('ai_request_finish');
 expect(rpc.mock.calls.map(c=>c[0])).not.toContain('ai_confirm');
});
