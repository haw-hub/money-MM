// Opt-in synthetic parsing only: never touches a personal account or database.
import {readFileSync} from 'node:fs';
import {parseEnv} from 'node:util';
import {beforeAll,describe,it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {GroqProvider,ProviderError,providerConfig} from '@/lib/ai/providers';
import {contextFor,instruction,outputJsonSchema} from '@/lib/ai/domain';
import {resolveCommands} from '@/lib/ai/commands';
import {planningSummary,type PlanningSnapshot} from '@/lib/finance/planning';
import {privacyText} from '@/lib/ai/privacy';
describe.skipIf(process.env.RUN_LIVE_AI_COMMANDS!=='1')('opt-in live low-friction commands',()=>{
 let provider:GroqProvider,unavailable=false;
 const snapshot:PlanningSnapshot={wallets:[{id:'10000000-0000-4000-8000-000000000001',name:'Cash',type:'cash',currency:'MMK',opening_balance:'300000',include_in_total:true,archived:false,color:'#7567F8',version:1}],categories:[{id:'10000000-0000-4000-8000-000000000002',name:'Food & Drinks',type:'expense',is_default:true}],transactions:[],plans:[],funds:[],occurrences:[],reads:[]};
 const today='2026-11-29';
 beforeAll(()=>{const config=providerConfig('groq',parseEnv(readFileSync('.env.local','utf8')));if(!config)throw new Error('Private verified Groq configuration required');provider=new GroqProvider(config.key,config.model);});
 it.each([
  ['en','i want to add 5000 ks for food','entry.save','5000'],
  ['my','စားဖို့ ၅၀၀၀ ကျပ် မှတ်ပေး','entry.save','5000'],
  ['en','i want to add 100000mmk as saving','saving.deposit','100000'],
  ['my','စုဖို့ ၁ သိန်း ဖယ်ပေး','saving.deposit','100000'],
 ] as const)('understands %s: %s without asking for normal defaults',async(language,text,operation,amount)=>{
  if(unavailable)throw new Error('Live check not run: provider unavailable in preceding case');
  try{
   const source=privacyText(text),raw=await provider.generate(instruction('command',language),JSON.stringify({request:source,context:contextFor('command',snapshot,planningSummary(snapshot,today),today)}),outputJsonSchema('command'));
   const result=resolveCommands(raw,snapshot,today,source,language);
   expect(result.question).toBe('');expect(result.actions).toMatchObject([{operation,payload:{amount,wallet_id:snapshot.wallets[0].id}}]);
  }catch(error){if(error instanceof ProviderError){unavailable=true;console.info(JSON.stringify({liveCheck:'commands',status:error.status??null}));}throw error;}
 },15000);
});
