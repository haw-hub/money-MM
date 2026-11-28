// Explicit synthetic quality checks; no account data, DB writes, retries or fallback.
import {readFileSync} from 'node:fs';
import {parseEnv} from 'node:util';
import {beforeAll,describe,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {GroqProvider,ProviderError,providerConfig} from '@/lib/ai/providers';
import {chatSchema} from '@/lib/ai/contracts';
import {contextFor,factsFor,instruction,outputJsonSchema,renderChat} from '@/lib/ai/domain';
import {planningSummary,type PlanningSnapshot} from '@/lib/finance/planning';

describe.skipIf(process.env.RUN_LIVE_AI_QUALITY!=='1')('opt-in live synthetic chat quality',()=>{
 let provider:GroqProvider,unavailable=false;
 const snapshot:PlanningSnapshot={wallets:[{id:'10000000-0000-4000-8000-000000000001',name:'Cash',type:'cash',currency:'MMK',opening_balance:'100000',include_in_total:true,archived:false,color:'#7567F8',version:1}],categories:[],transactions:[],plans:[],funds:[],occurrences:[],reads:[],expected_income:'200000'};
 const planning=planningSummary(snapshot,'2026-11-28');
 beforeAll(()=>{const config=providerConfig('groq',parseEnv(readFileSync('.env.local','utf8')));if(!config)throw new Error('Private verified Groq configuration required');provider=new GroqProvider(config.key,config.model);});
 async function answer(request:string,language:'my'|'en',recent_messages:object[]=[]){
  try{
   const raw=chatSchema.parse(await provider.generate(instruction('chat',language),JSON.stringify({request,context:contextFor('chat',snapshot,planning,'2026-11-28'),...(recent_messages.length?{recent_messages}:{})}),outputJsonSchema('chat')));
   const rendered=renderChat(raw,factsFor(snapshot,planning),language);
   console.info(JSON.stringify({syntheticChat:request,answer:rendered}));
   return {raw,rendered};
  }catch(error){unavailable=true;if(error instanceof ProviderError)console.info(JSON.stringify({liveCheck:'groq-chat',httpStatus:error.status??null,transient:error.transient}));throw error;}
 }
 it('uses verified inline funds, not a fabricated salary or budget',async ctx=>{
  if(unavailable)ctx.skip();
  const {raw,rendered}=await answer('လက်ရှိ သုံးနိုင်တဲ့ငွေ ဘယ်လောက်ရှိလဲ။ ခန့်မှန်းဝင်ငွေပါ ထည့်တွက်ထားလား။','my');
  expect(raw.explanation.includes('{{spendable}}')||raw.facts.includes('spendable')).toBe(true);expect(rendered).toContain('100,000 MMK');expect(rendered).not.toContain('{{');expect(rendered).toMatch(/[က-အ]/);
 },15000);
 it('resolves an explicitly supplied transfer follow-up without making it an expense',async ctx=>{
  if(unavailable)ctx.skip();
  const {raw,rendered}=await answer('How do I enter that in this app?','en',[{role:'user',content:'I want to move money between my Cash and mobile wallet, not spend it.'},{role:'assistant',content:'Use a transfer between your own wallets.'}]);
  expect(raw.facts).toEqual([]);expect(rendered.toLowerCase()).toContain('transfer');expect(rendered.toLowerCase()).toMatch(/records/);
 },15000);
});
