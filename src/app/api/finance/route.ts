import {createClient} from "@/lib/supabase/server";
import {supabaseConfig} from "@/lib/supabase/config";
import {allowRequest,json,readBody,sameOrigin} from "@/lib/security/http";
import {mutationSchema} from "@/lib/validation/finance";

export async function POST(request:Request){
  if(!sameOrigin(request))return json({error:"FORBIDDEN"},403);
  if(!supabaseConfig())return json({error:"NOT_CONFIGURED"},503);
  try{
    const supabase=await createClient();
    const {data:{user},error}=await supabase.auth.getUser();
    if(error||!user)return json({error:"UNAUTHORIZED"},401);
    if(!allowRequest(`finance:${user.id}`,60))return json({error:"RATE_LIMITED"},429);
    const parsed=mutationSchema.safeParse(await readBody(request));
    if(!parsed.success)return json({error:"INVALID_INPUT"},400);
    const {data,error:saveError}=await supabase.rpc("finance_mutate",parsed.data);
    if(saveError){
      const known=["STALE_VERSION","IDEMPOTENCY_CONFLICT","WALLET_HAS_HISTORY","EXPENSE_HAS_REFUNDS","REFUND_EXCEEDS_EXPENSE","OPENING_BALANCE_IMMUTABLE","INVALID_DATE","INVALID_REFUND","INVALID_WALLET","INVALID_CATEGORY","NOT_FOUND"];
      const reason=known.find(code=>saveError.message?.includes(code));
      if(saveError.code==="PGRST202")return json({error:"MIGRATION_REQUIRED"},503);
      return json({error:reason??(saveError.code==="23505"?"NAME_EXISTS":"SAVE_FAILED")},reason==="NOT_FOUND"?404:reason?.includes("VERSION")||reason?.includes("CONFLICT")?409:400);
    }
    return json({ok:true,id:data});
  }catch{return json({error:"INVALID_REQUEST"},400);}
}
