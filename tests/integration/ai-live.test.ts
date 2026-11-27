// Explicit opt-in only: never send prompts during the normal regression suite.
import {readFileSync} from 'node:fs';
import {parseEnv} from 'node:util';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {GroqProvider,providerConfig} from '@/lib/ai/providers';
import {instruction,outputJsonSchema,resolveExtraction,resolveBudgets,renderChat,factsFor,contextFor} from '@/lib/ai/domain';
import {privacyText} from '@/lib/ai/privacy';
import {planningSummary,type PlanningSnapshot} from '@/lib/finance/planning';

describe.skipIf(process.env.RUN_LIVE_AI!=='1')('opt-in live Groq synthetic smoke checks',()=>{
 let provider:GroqProvider;
 const today='2026-11-27';
 const snapshot:PlanningSnapshot={wallets:[{id:'10000000-0000-4000-8000-000000000001',name:'Cash',type:'cash',currency:'MMK',opening_balance:'100000',include_in_total:true,archived:false,color:'#7567F8',version:1}],categories:[{id:'10000000-0000-4000-8000-000000000002',name:'Food',type:'expense'}],transactions:[],plans:[],funds:[],occurrences:[],reads:[],expected_income:'200000'};
 const planning=planningSummary(snapshot,today);
 beforeAll(()=>{
  const config=providerConfig('groq',parseEnv(readFileSync('.env.local','utf8')));
  if(!config)throw new Error('Live check requires private Groq configuration and operator free-tier confirmation');
  provider=new GroqProvider(config.key,config.model);
  const realFetch=globalThis.fetch;
  vi.spyOn(globalThis,'fetch').mockImplementation(async(...args)=>{
   const response=await realFetch(...args);
   if(!response.ok){
    // Status/allowlisted code only; never log prompts, headers or provider text.
    let code='unclassified';
    try{const error=await response.clone().json();const candidate=error?.error?.code;if(['rate_limit_exceeded','json_validate_failed','model_not_found','invalid_api_key','context_length_exceeded'].includes(candidate))code=candidate;}catch{}
    console.info(JSON.stringify({liveCheck:'groq',httpStatus:response.status,errorCode:code}));
   }
   return response;
  });
 });
 afterAll(()=>vi.restoreAllMocks());
 it.each([
  ['en','Today I spent 5000 MMK from Cash on lunch in the Food category.'],
  ['my','ဒီနေ့ Cash ပိုက်ဆံအိတ်ကနေ နေ့လယ်စာအတွက် ၅၀၀၀ ကျပ် သုံးတယ်။ အမျိုးအစားက Food ပါ။'],
 ] as const)('extracts %s without any database writes',async(language,text)=>{
  const source=privacyText(text);
  const raw=await provider.generate(instruction('extract',language),JSON.stringify({text:source,context:contextFor('extract',snapshot,planning,today)}),outputJsonSchema('extract'));
  const result=resolveExtraction(raw,snapshot,today,source);
  expect(result.items).toHaveLength(1);
  expect(result.items[0]).toMatchObject({kind:'expense',amount:'5000',wallet_id:snapshot.wallets[0].id,category_id:snapshot.categories[0].id,occurred_on:today});
 },15000);
 it('returns schema-valid Burmese chat with deterministic monetary facts',async()=>{
  const raw=await provider.generate(instruction('chat','my'),JSON.stringify({text:'သုံးနိုင်တဲ့ငွေကို ဘယ်လိုစီမံသင့်လဲ။',context:contextFor('chat',snapshot,planning,today)}),outputJsonSchema('chat'));
  const rendered=renderChat(raw,factsFor(snapshot,planning),'my');
  expect(rendered).toMatch(/[က-အ]/);
 },15000);
 it('proposes an unconfirmed budget without saving',async()=>{
  const raw=await provider.generate(instruction('budget','en'),JSON.stringify({text:'Propose exactly 50000 MMK for Food for 2026-12.',context:contextFor('budget',snapshot,planning,today)}),outputJsonSchema('budget'));
  expect(resolveBudgets(raw,snapshot).items).toHaveLength(1);
  expect(resolveBudgets(raw,snapshot).items[0]).toMatchObject({kind:'budget',amount:'50000',due_on:'2026-12-01',category_id:snapshot.categories[0].id});
 },15000);
});
