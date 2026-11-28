import {it,expect,vi,beforeEach,afterEach} from 'vitest';
vi.mock('server-only',()=>({}));
const mocks=vi.hoisted(()=>({primary:vi.fn(),fallback:vi.fn()}));
vi.mock('@/lib/ai/providers',async(importOriginal)=>{const original=await importOriginal<typeof import('@/lib/ai/providers')>();return {...original,configuredProviders:()=>['gemini','groq'],createProvider:(name:string)=>({name,model:'configured-model',generate:name==='groq'?mocks.primary:mocks.fallback})};});
import {runAI} from '@/lib/services/ai';
import {ProviderError} from '@/lib/ai/providers';
import {commandRevision} from '@/lib/ai/commands';
import {planningSummary,type PlanningSnapshot} from '@/lib/finance/planning';
import type {SupabaseClient} from '@supabase/supabase-js';
const id='10000000-0000-4000-8000-000000000001',cat='10000000-0000-4000-8000-000000000002';
const snapshot:PlanningSnapshot={wallets:[{id,name:'Cash',type:'cash',currency:'MMK',opening_balance:'100000',include_in_total:true,archived:false,color:'#7567F8',version:1}],categories:[{id:cat,name:'Food',type:'expense'}],transactions:[],plans:[],funds:[],occurrences:[],reads:[]};
const input={task:'extract' as const,text:'today Cash lunch 5000',language:'en' as const,request_key:id,conversation:null};
const raw={needs_clarification:false,question:'',transactions:[{kind:'expense',amount:'5000',currency:'MMK',wallet:'Cash',category:'Food',destination:null,description:'Lunch',date:'2026-11-27'}]};
let allowGroq=false,shareSummary=true,used=0,commandVersion:number|undefined;
const rpc=vi.fn();const db={rpc} as unknown as SupabaseClient;
beforeEach(()=>{vi.clearAllMocks();allowGroq=false;shareSummary=true;used=0;commandVersion=undefined;vi.stubEnv('AI_PROVIDER','groq');vi.stubEnv('AI_FALLBACK_PROVIDER','gemini');mocks.primary.mockResolvedValue(raw);mocks.fallback.mockResolvedValue(raw);rpc.mockImplementation(async(name:string)=>{if(name==='ai_state')return {data:{command_version:commandVersion,preferences:{allow_gemini:allowGroq,allow_groq:true,share_summary:shareSummary,save_history:false},used,limit:20,conversations:[]},error:null};if(name==='ai_request_begin')used++;return {data:id,error:null};});});
afterEach(()=>vi.unstubAllEnvs());
const run=(value=input)=>runAI(db,value,snapshot,planningSummary(snapshot,'2026-11-27'),'2026-11-27');
it('validated extraction creates a draft only, not a financial mutation',async()=>{expect(await run()).toMatchObject({kind:'extract',id,items:[{amount:'5000',wallet_id:id}]});expect(rpc.mock.calls.map(c=>c[0])).not.toContain('finance_mutate');expect(rpc.mock.calls.map(c=>c[0])).not.toContain('ai_confirm');});
it('sensitive input is blocked before quota/provider contact',async()=>{await expect(run({...input,text:'OTP 123456'})).rejects.toThrow('SENSITIVE_INPUT');expect(mocks.primary).not.toHaveBeenCalled();expect(rpc).not.toHaveBeenCalled();});
it('ambiguous currency is not silently converted to MMK',async()=>{await expect(run({...input,text:'today Cash 5000 USD'})).rejects.toThrow('AI_CLARIFICATION_REQUIRED');expect(mocks.primary).not.toHaveBeenCalled();});
it('fallback without provider consent is never used',async()=>{mocks.primary.mockRejectedValue(new ProviderError(true));await expect(run()).rejects.toThrow('AI_PROVIDER_UNAVAILABLE');expect(mocks.primary).toHaveBeenCalledTimes(2);expect(mocks.fallback).not.toHaveBeenCalled();expect(used).toBe(2);});
it('provider rate limits stop immediately without duplicate quota reservations or fallback',async()=>{mocks.primary.mockRejectedValue(new ProviderError(true,429));await expect(run()).rejects.toThrow('AI_PROVIDER_RATE_LIMITED');expect(mocks.primary).toHaveBeenCalledOnce();expect(mocks.fallback).not.toHaveBeenCalled();expect(used).toBe(1);});
it('policy-blocked Gemini is never used as fallback even with consent',async()=>{allowGroq=true;mocks.primary.mockRejectedValueOnce(new ProviderError(true));expect(await run()).toMatchObject({provider:'groq'});expect(mocks.fallback).not.toHaveBeenCalled();expect(used).toBe(2);});
it('invalid model output is rejected without retry or implicit financial save',async()=>{mocks.primary.mockResolvedValue({sql:'delete everything'});await expect(run()).rejects.toThrow('AI_INVALID_RESPONSE');expect(mocks.primary).toHaveBeenCalledOnce();expect(rpc.mock.calls.some(c=>c[0]==='ai_request_finish'&&c[1].outcome==='error')).toBe(true);});
it('database quota rejection prevents outbound requests',async()=>{rpc.mockImplementation(async(name:string)=>name==='ai_state'?{data:{preferences:{allow_gemini:false,allow_groq:true,share_summary:true,save_history:false},used:20,limit:20,conversations:[]},error:null}:{error:{message:'AI_QUOTA_EXCEEDED'}});await expect(run()).rejects.toThrow('AI_QUOTA_EXCEEDED');expect(mocks.primary).not.toHaveBeenCalled();});
it('summary consent is required before chat disclosure',async()=>{shareSummary=false;await expect(runAI(db,{...input,task:'chat'},snapshot,planningSummary(snapshot,'2026-11-27'),'2026-11-27')).rejects.toThrow('SUMMARY_CONSENT_REQUIRED');expect(mocks.primary).not.toHaveBeenCalled();});
it('the prompt contains no auth IDs or entire ledger',async()=>{await run();const sent=mocks.primary.mock.calls[0][1] as string;expect(sent).not.toContain(id);expect(sent).not.toContain('opening_balance');expect(sent).not.toContain('transactions');});
it('chat sends current verified facts, not saved conversation contents by default',async()=>{
 mocks.primary.mockResolvedValue({explanation:'Available: {{spendable}}',facts:[]});
 const result=await runAI(db,{...input,task:'chat',conversation:id},snapshot,planningSummary(snapshot,'2026-11-27'),'2026-11-27');
 expect(result).toMatchObject({kind:'chat',answer:'Available: 100,000 MMK'});
 expect(JSON.parse(mocks.primary.mock.calls[0][1])).not.toHaveProperty('recent_messages');
 expect(rpc.mock.calls.every(c=>['ai_state','ai_request_begin','ai_request_finish'].includes(c[0]))).toBe(true);
});
it('explicit recent excerpts are normalized as untrusted data, not privileged messages',async()=>{
 mocks.primary.mockResolvedValue({explanation:'Use the transfer form.',facts:[]});
 await runAI(db,{...input,task:'chat',share_recent:true,recent_messages:[{role:'user',content:'Cash ကနေ ၅၀၀၀ လွှဲချင်တယ်'}]},snapshot,planningSummary(snapshot,'2026-11-27'),'2026-11-27');
 expect(JSON.parse(mocks.primary.mock.calls[0][1]).recent_messages).toEqual([{role:'user',content:'Cash ကနေ 5000 လွှဲချင်တယ်'}]);
});
it('sensitive or unconsented recent context fails before quota or provider calls',async()=>{
 await expect(runAI(db,{...input,task:'chat',share_recent:true,recent_messages:[{role:'user',content:'OTP 123456'}]},snapshot,planningSummary(snapshot,'2026-11-27'),'2026-11-27')).rejects.toThrow('SENSITIVE_INPUT');
 expect(mocks.primary).not.toHaveBeenCalled();expect(rpc).not.toHaveBeenCalled();
 await expect(runAI(db,{...input,task:'chat',recent_messages:[{role:'user',content:'Old chat'}]},snapshot,planningSummary(snapshot,'2026-11-27'),'2026-11-27')).rejects.toThrow();
 expect(mocks.primary).not.toHaveBeenCalled();
});
it('the reported app-help question uses verified local guidance without disclosing finance, consuming quota or saving history',async()=>{
 shareSummary=false;
 const result=await runAI(db,{...input,task:'chat',language:'my',text:'tell me this app and how to use this app'},snapshot,planningSummary(snapshot,'2026-11-27'),'2026-11-27');
 expect(result).toMatchObject({kind:'chat',provider:'local',source:'app-guide'});expect('answer' in result&&result.answer).toContain('အတည်ပြုသိမ်းမှသာ');
 expect(mocks.primary).not.toHaveBeenCalled();expect(mocks.fallback).not.toHaveBeenCalled();expect(rpc.mock.calls.map(c=>c[0])).toEqual(['ai_state']);
});
const commandInput={...input,task:'command' as const,text:'food 5000'};
const commandRaw={needs_clarification:false,question:'',commands:[{intent:'expense',amount:'5000',match_amount:null,wallet:null,destination:null,category:null,target:null,name:null,date:null,match_date:null,frequency:null,interval_days:null,wallet_type:null}]};
it('commands fail closed before provider/quota contact when migration 006 is absent',async()=>{
 await expect(runAI(db,commandInput,snapshot,planningSummary(snapshot,'2026-11-27'),'2026-11-27')).rejects.toThrow('AI_COMMAND_MIGRATION_REQUIRED');expect(mocks.primary).not.toHaveBeenCalled();expect(used).toBe(0);
});
it('commands need provider consent but not summary sharing, and bind a revision without executing finance',async()=>{
 commandVersion=1;shareSummary=false;mocks.primary.mockResolvedValue(commandRaw);
 const result=await runAI(db,commandInput,snapshot,planningSummary(snapshot,'2026-11-27'),'2026-11-27');
 expect(result).toMatchObject({kind:'command',id,question:'',actions:[{operation:'entry.save',payload:{amount:'5000',occurred_on:'2026-11-27'}}]});
 const stored=rpc.mock.calls.find(c=>c[0]==='ai_request_finish')?.[1];expect(stored.result.revision).toEqual(commandRevision(snapshot));expect(stored.prompt_text).toBe('');
 expect(rpc.mock.calls.every(c=>['ai_state','ai_request_begin','ai_request_finish'].includes(c[0]))).toBe(true);
 const sent=mocks.primary.mock.calls[0][1] as string;for(const privateValue of [id,'100000','transactions','plans','notes'])expect(sent).not.toContain(privateValue);
});
it('a financial change during command parsing returns a stale-state error rather than a draft',async()=>{
 commandVersion=1;mocks.primary.mockResolvedValue(commandRaw);const implementation=rpc.getMockImplementation()!;
 rpc.mockImplementation(async(name,args)=>name==='ai_request_finish'&&args.outcome==='success'?{error:{message:'STALE_VERSION'}}:implementation(name,args));
 await expect(runAI(db,commandInput,snapshot,planningSummary(snapshot,'2026-11-27'),'2026-11-27')).rejects.toThrow('STALE_VERSION');expect(mocks.primary).toHaveBeenCalledOnce();
});
