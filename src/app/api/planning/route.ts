import {createClient} from '@/lib/supabase/server';
import {supabaseConfig} from '@/lib/supabase/config';
import {allowRequest,json,readBody,sameOrigin} from '@/lib/security/http';
import {planningMutation} from '@/lib/validation/planning';
export async function POST(request:Request){
 if(!sameOrigin(request))return json({error:'FORBIDDEN'},403);
 if(!supabaseConfig())return json({error:'NOT_CONFIGURED'},503);
 try{
 const db=await createClient(),{data:{user},error}=await db.auth.getUser();
 if(error||!user)return json({error:'UNAUTHORIZED'},401);
 if(!allowRequest(`planning:${user.id}`,60))return json({error:'RATE_LIMITED'},429);
 const parsed=planningMutation.safeParse(await readBody(request));if(!parsed.success)return json({error:'INVALID_INPUT'},400);
 const {data,error:failure}=await db.rpc('planning_mutate',parsed.data);
 if(failure){
 if(failure.code==='PGRST202')return json({error:'MIGRATION_REQUIRED'},503);
 const reason=['STALE_VERSION','IDEMPOTENCY_CONFLICT','INVALID_WALLET','INVALID_CATEGORY','INVALID_FUND','NOT_FOUND','PAID_BILL_IMMUTABLE','SCHEDULE_IMMUTABLE','FUND_WALLET_IMMUTABLE','FUND_WALLET_MISMATCH','INVALID_DATE'].find(c=>failure.message?.includes(c));
 return json({error:reason??(failure.code==='23505'?'DUPLICATE_PLAN':'SAVE_FAILED')},reason==='NOT_FOUND'?404:reason==='STALE_VERSION'||reason==='IDEMPOTENCY_CONFLICT'?409:400);
 }
 return json({ok:true,id:data});
 }catch{return json({error:'INVALID_REQUEST'},400);}
}
