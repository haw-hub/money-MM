import {z} from 'zod';
import {createClient} from '@/lib/supabase/server';
import {supabaseConfig} from '@/lib/supabase/config';
import {allowRequest,json,readBody,sameOrigin} from '@/lib/security/http';
import {requestSchema,preferencesSchema,confirmSchema} from '@/lib/ai/contracts';
import {aiState,runAI} from '@/lib/services/ai';
import {loadFinance} from '@/lib/services/finance';
const actionSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('generate'),payload:requestSchema}).strict(),
 z.object({action:z.literal('preferences'),payload:preferencesSchema}).strict(),
 z.object({action:z.literal('confirm'),payload:confirmSchema}).strict(),
 z.object({action:z.literal('delete'),payload:z.object({conversation:z.uuid(),confirmed:z.literal(true)}).strict()}).strict(),
 z.object({action:z.literal('history'),payload:z.object({conversation:z.uuid()}).strict()}).strict(),
 z.object({action:z.literal('discard'),payload:z.object({draft_id:z.uuid()}).strict()}).strict(),
]);
export async function POST(request:Request){
 if(!sameOrigin(request))return json({error:'FORBIDDEN'},403);
 if(!supabaseConfig())return json({error:'NOT_CONFIGURED'},503);
 try{
 const db=await createClient(),{data:{user},error}=await db.auth.getUser();if(error||!user)return json({error:'UNAUTHORIZED'},401);
 if(!allowRequest(`ai:${user.id}`,30))return json({error:'RATE_LIMITED'},429);
 const parsed=actionSchema.safeParse(await readBody(request));if(!parsed.success)return json({error:'INVALID_INPUT'},400);
 const {action,payload}=parsed.data;
 if(action==='generate'){
  const finance=await loadFinance();if(finance.migrationRequired||finance.planningRequired)return json({error:'MIGRATION_REQUIRED'},503);
  const result=await runAI(db,payload,finance.snapshot,finance.planning,finance.today);return json({ok:true,...result});
 }
 if(action==='history'){
  const messages=await db.from('ai_messages').select('id,role,content,created_at').eq('user_id',user.id).eq('conversation_id',payload.conversation).order('created_at',{ascending:false}).order('role',{ascending:true}).limit(40);
  if(messages.error)return json({error:'AI_UNAVAILABLE'},503);return json({messages:messages.data.reverse()});
 }
 if(action==='discard'){
  const result=await db.rpc('ai_discard_draft',{draft_id:payload.draft_id});
  if(result.error)return json({error:result.error.message?.includes('ALREADY_APPLIED')?'ALREADY_APPLIED':result.error.code==='PGRST202'?'AI_COMMAND_MIGRATION_REQUIRED':'AI_UNAVAILABLE'},409);
  return json({ok:true});
 }
 const result=action==='preferences'?await db.rpc('ai_settings_save',{payload}):action==='delete'?await db.rpc('ai_delete_conversation',{conversation:payload.conversation}):await db.rpc('ai_confirm',{draft_id:payload.draft_id,confirmed:payload.confirmed,payload:payload.kind==='command'?payload.actions:payload.items,request_key:payload.request_key});
 if(result.error){const code=['STALE_VERSION','IDEMPOTENCY_CONFLICT','ALREADY_APPLIED','DRAFT_EXPIRED','DRAFT_DISCARDED','NOT_FOUND','CONFIRMATION_REQUIRED','INSUFFICIENT_FUNDS','WALLET_HAS_HISTORY','EXPENSE_HAS_REFUNDS','REFUND_EXCEEDS_EXPENSE','PAID_BILL_IMMUTABLE'].find(c=>result.error.message?.includes(c));return json({error:result.error.code==='PGRST202'?'AI_MIGRATION_REQUIRED':code??'SAVE_FAILED'},code==='STALE_VERSION'||code==='IDEMPOTENCY_CONFLICT'?409:400);}
 // A committed financial write must not be reported as failed just because a
 // subsequent read/usage refresh failed. The persistent receipt handles retries.
 if(action==='confirm')return json({ok:true,id:result.data});
 return json({ok:true,id:result.data,state:await aiState(db)});
 }catch(error){
 const allowed=['AI_COMMAND_MIGRATION_REQUIRED','STALE_VERSION','DRAFT_DISCARDED','SENSITIVE_INPUT','AMBIGUOUS_AMOUNT','CONSENT_REQUIRED','SUMMARY_CONSENT_REQUIRED','AI_NOT_CONFIGURED','AI_MIGRATION_REQUIRED','AI_QUOTA_EXCEEDED','REQUEST_ALREADY_USED','AI_CLARIFICATION_REQUIRED','AI_DUPLICATE_PROPOSAL','AI_CONTEXT_TOO_LARGE','AI_PROVIDER_UNAVAILABLE','AI_PROVIDER_RATE_LIMITED','AI_INVALID_RESPONSE','AI_PROVIDER_POLICY_BLOCKED'];
 const code=error instanceof Error&&allowed.includes(error.message)?error.message:'AI_UNAVAILABLE';
 return json({error:code},code==='AI_QUOTA_EXCEEDED'||code==='AI_PROVIDER_RATE_LIMITED'?429:code==='STALE_VERSION'?409:code==='SENSITIVE_INPUT'||code==='AMBIGUOUS_AMOUNT'?400:503);
 }
}
