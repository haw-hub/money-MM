import 'server-only';
import {randomUUID} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {z} from 'zod';
import {preferencesSchema,requestSchema,type AIState,type ProviderName} from '@/lib/ai/contracts';
import {configuredProviders,createProvider,ProviderError,financialProviderAllowed} from '@/lib/ai/providers';
import {contextFor,factsFor,instruction,outputJsonSchema,resolveExtraction,resolveBudgets,renderChat} from '@/lib/ai/domain';
import {privacyText} from '@/lib/ai/privacy';
import {assertMmkExtraction} from '@/lib/ai/currency';
import type {PlanningSnapshot,planningSummary} from '@/lib/finance/planning';
export const emptyPreferences={allow_gemini:false,allow_groq:false,share_summary:false,save_history:false};
export function limits(){const parse=(value:string|undefined,fallback:number)=>value&&/^\d+$/.test(value)?Math.max(1,Math.min(fallback,Number(value))):fallback;return {user:parse(process.env.AI_DAILY_USER_LIMIT,20),global:parse(process.env.AI_DAILY_GLOBAL_LIMIT,100)};}
export async function aiState(db:SupabaseClient){
 const {data,error}=await db.rpc('ai_state');if(error)throw new Error(error.code==='PGRST202'?'AI_MIGRATION_REQUIRED':'AI_UNAVAILABLE');
 const state=data as AIState;state.preferences=preferencesSchema.parse({...emptyPreferences,...state.preferences});
 return {...state,limit:Math.min(state.limit,limits().user),providers:configuredProviders(),primary:process.env.AI_PROVIDER==='gemini'?'gemini' as const:'groq' as const};
}
export async function runAI(db:SupabaseClient,input:z.infer<typeof requestSchema>,snapshot:PlanningSnapshot,planning:ReturnType<typeof planningSummary>,today:string){
 const text=privacyText(input.text),state=await aiState(db);
 if(input.task==='extract')assertMmkExtraction(text);
 const primary:ProviderName=process.env.AI_PROVIDER==='gemini'?'gemini':'groq';
 if(!financialProviderAllowed(primary))throw new Error('AI_PROVIDER_POLICY_BLOCKED');
 const permitted=(name:ProviderName)=>name==='gemini'?state.preferences.allow_gemini:state.preferences.allow_groq;
 if(!permitted(primary))throw new Error('CONSENT_REQUIRED');
 if(input.task!=='extract'&&!state.preferences.share_summary)throw new Error('SUMMARY_CONSENT_REQUIRED');
 const provider=createProvider(primary);if(!provider)throw new Error('AI_NOT_CONFIGURED');
 const fallbackName=process.env.AI_FALLBACK_PROVIDER;
 const fallback=(fallbackName==='gemini'||fallbackName==='groq')&&fallbackName!==primary&&financialProviderAllowed(fallbackName)&&permitted(fallbackName)?createProvider(fallbackName):null;
 const payload=JSON.stringify({request:text,context:contextFor(input.task,snapshot,planning,today)});
 if(payload.length>20000)throw new Error('AI_CONTEXT_TOO_LARGE');
 let current=provider;
 for(let attempt=0;attempt<2;attempt++){
  const requestId=attempt===0?input.request_key:randomUUID();
  const reserved=await db.rpc('ai_request_begin',{request_id:requestId,provider_name:current.name,model_name:current.model,task_name:input.task,requested_user_limit:limits().user,requested_global_limit:limits().global});
  if(reserved.error){const known=['CONSENT_REQUIRED','SUMMARY_CONSENT_REQUIRED','AI_QUOTA_EXCEEDED','REQUEST_ALREADY_USED'].find(c=>reserved.error.message?.includes(c));throw new Error(known??'AI_UNAVAILABLE');}
  try{
   const raw=await current.generate(instruction(input.task,input.language),payload,outputJsonSchema(input.task));
   let result:object,stored:object;
   if(input.task==='extract'){
    const draft=resolveExtraction(raw,snapshot,today,text);draft.items.forEach(i=>privacyText(i.description));result={kind:'extract',...draft};stored=result;
   }else if(input.task==='budget'){
    const draft=resolveBudgets(raw,snapshot);draft.reasons.forEach(privacyText);result={kind:'budget',...draft};stored=result;
   }else{const answer=renderChat(raw,factsFor(snapshot,planning),input.language);result={kind:'chat',answer};stored={answer};}
   const complete=await db.rpc('ai_request_finish',{request_id:requestId,outcome:'success',result:stored,prompt_text:input.task==='chat'?text:'',conversation:input.conversation});
   if(complete.error)throw new Error('AI_SAVE_FAILED');
   const usage=await aiState(db).catch(()=>null);
   return {...result,id:complete.data,provider:current.name,usage};
  }catch(error){
   await db.rpc('ai_request_finish',{request_id:requestId,outcome:'error',result:null,prompt_text:'',conversation:null});
   if(attempt===0&&error instanceof ProviderError&&error.transient){current=fallback??provider;await new Promise(resolve=>setTimeout(resolve,250));continue;}
   if(error instanceof Error&&['AI_CLARIFICATION_REQUIRED','AI_DUPLICATE_PROPOSAL'].includes(error.message))throw error;
   throw new Error(error instanceof ProviderError?'AI_PROVIDER_UNAVAILABLE':'AI_INVALID_RESPONSE');
  }
 }
 throw new Error('AI_PROVIDER_UNAVAILABLE');
}
