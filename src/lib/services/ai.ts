import 'server-only';
import {randomUUID} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {z} from 'zod';
import {preferencesSchema,requestSchema,type AIState,type ProviderName} from '@/lib/ai/contracts';
import {configuredProviders,createProvider,ProviderError,financialProviderAllowed} from '@/lib/ai/providers';
import {contextFor,factsFor,instruction,outputJsonSchema,resolveExtraction,resolveBudgets,renderChat} from '@/lib/ai/domain';
import {privacyText} from '@/lib/ai/privacy';
import {assertMmkExtraction} from '@/lib/ai/currency';
import {appHelp} from '@/lib/ai/app-help';
import {resolveCommands,commandRevision} from '@/lib/ai/commands';
import type {PlanningSnapshot,planningSummary} from '@/lib/finance/planning';
export const emptyPreferences={allow_gemini:false,allow_groq:false,share_summary:false,save_history:false};
export function limits(){const parse=(value:string|undefined,fallback:number)=>value&&/^\d+$/.test(value)?Math.max(1,Math.min(fallback,Number(value))):fallback;return {user:parse(process.env.AI_DAILY_USER_LIMIT,20),global:parse(process.env.AI_DAILY_GLOBAL_LIMIT,100)};}
export async function aiState(db:SupabaseClient){
 const {data,error}=await db.rpc('ai_state');if(error)throw new Error(error.code==='PGRST202'?'AI_MIGRATION_REQUIRED':'AI_UNAVAILABLE');
 const state=data as AIState;state.preferences=preferencesSchema.parse({...emptyPreferences,...state.preferences});
 return {...state,limit:Math.min(state.limit,limits().user),providers:configuredProviders(),primary:process.env.AI_PROVIDER==='gemini'?'gemini' as const:'groq' as const};
}
export async function runAI(db:SupabaseClient,input:z.infer<typeof requestSchema>,snapshot:PlanningSnapshot,planning:ReturnType<typeof planningSummary>,today:string){
 // Validate context here too: service callers must not bypass the API contract.
 input=requestSchema.parse(input);
 const text=privacyText(input.text),recent=input.share_recent&&input.task==='chat'?input.recent_messages?.map(m=>({...m,content:privacyText(m.content)}))??[]:[],state=await aiState(db);
 // Known product instructions do not need private summaries or cloud inference.
 const help=input.task==='chat'?appHelp(text,input.language):null;
 if(help)return {kind:'chat',answer:help,id:input.conversation,provider:'local',source:'app-guide',usage:state};
 if(input.task==='command'&&state.command_version!==1)throw new Error('AI_COMMAND_MIGRATION_REQUIRED');
 if(input.task==='extract'||input.task==='command')assertMmkExtraction(text);
 const primary:ProviderName=process.env.AI_PROVIDER==='gemini'?'gemini':'groq';
 if(!financialProviderAllowed(primary))throw new Error('AI_PROVIDER_POLICY_BLOCKED');
 const permitted=(name:ProviderName)=>name==='gemini'?state.preferences.allow_gemini:state.preferences.allow_groq;
 if(!permitted(primary))throw new Error('CONSENT_REQUIRED');
 if(['chat','budget'].includes(input.task)&&!state.preferences.share_summary)throw new Error('SUMMARY_CONSENT_REQUIRED');
 const provider=createProvider(primary);if(!provider)throw new Error('AI_NOT_CONFIGURED');
 const fallbackName=process.env.AI_FALLBACK_PROVIDER;
 const fallback=(fallbackName==='gemini'||fallbackName==='groq')&&fallbackName!==primary&&financialProviderAllowed(fallbackName)&&permitted(fallbackName)?createProvider(fallbackName):null;
 const payload=JSON.stringify({request:text,context:contextFor(input.task,snapshot,planning,today),...(recent.length?{recent_messages:recent}:{})});
 if(payload.length>20000)throw new Error('AI_CONTEXT_TOO_LARGE');
 let current=provider;
 for(let attempt=0;attempt<2;attempt++){
  const requestId=attempt===0?input.request_key:randomUUID();
  const reserved=await db.rpc('ai_request_begin',{request_id:requestId,provider_name:current.name,model_name:current.model,task_name:input.task,requested_user_limit:limits().user,requested_global_limit:limits().global});
  if(reserved.error){const known=['CONSENT_REQUIRED','SUMMARY_CONSENT_REQUIRED','AI_QUOTA_EXCEEDED','REQUEST_ALREADY_USED'].find(c=>reserved.error.message?.includes(c));throw new Error(known??'AI_UNAVAILABLE');}
  try{
   const raw=await current.generate(instruction(input.task,input.language),payload,outputJsonSchema(input.task));
   let result:object,stored:object;
   if(input.task==='command'){
    const draft=resolveCommands(raw,snapshot,today,text,input.language,input.preferred_wallet,input.selected_record);
    result={kind:'command',...draft};stored={...result,revision:commandRevision(snapshot)};
   }else if(input.task==='extract'){
    const draft=resolveExtraction(raw,snapshot,today,text);draft.items.forEach(i=>privacyText(i.description));result={kind:'extract',...draft};stored=result;
   }else if(input.task==='budget'){
    const draft=resolveBudgets(raw,snapshot);draft.reasons.forEach(privacyText);result={kind:'budget',...draft};stored=result;
   }else{const answer=renderChat(raw,factsFor(snapshot,planning),input.language);result={kind:'chat',answer};stored={answer};}
   const complete=await db.rpc('ai_request_finish',{request_id:requestId,outcome:'success',result:stored,prompt_text:input.task==='chat'?text:'',conversation:input.conversation});
   if(complete.error)throw new Error(complete.error.message?.includes('STALE_VERSION')?'STALE_VERSION':'AI_SAVE_FAILED');
   const usage=await aiState(db).catch(()=>null);
   return {...result,id:complete.data,provider:current.name,usage};
  }catch(error){
   await db.rpc('ai_request_finish',{request_id:requestId,outcome:'error',result:null,prompt_text:'',conversation:null});
   // A short automatic retry cannot resolve a provider quota window. Do not
   // consume another app slot or send the same private request to a fallback.
   if(error instanceof ProviderError&&error.status===429)throw new Error('AI_PROVIDER_RATE_LIMITED');
   if(attempt===0&&error instanceof ProviderError&&error.transient){current=fallback??provider;await new Promise(resolve=>setTimeout(resolve,250));continue;}
   if(error instanceof Error&&['AI_CLARIFICATION_REQUIRED','AI_DUPLICATE_PROPOSAL','STALE_VERSION'].includes(error.message))throw error;
   throw new Error(error instanceof ProviderError?'AI_PROVIDER_UNAVAILABLE':'AI_INVALID_RESPONSE');
  }
 }
 throw new Error('AI_PROVIDER_UNAVAILABLE');
}
