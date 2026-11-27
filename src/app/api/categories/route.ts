import {z} from "zod";
import {createClient} from "@/lib/supabase/server";
import {supabaseConfig} from "@/lib/supabase/config";
import {json,readBody,sameOrigin} from "@/lib/security/http";
const input=z.object({name:z.string().trim().min(1).max(60),type:z.enum(["income","expense"])}).strict();
export async function POST(request:Request){
  if(!sameOrigin(request))return json({error:"FORBIDDEN"},403);
  if(!supabaseConfig())return json({error:"NOT_CONFIGURED"},503);
  try{
    const supabase=await createClient();const {data:{user},error}=await supabase.auth.getUser();
    if(error||!user)return json({error:"UNAUTHORIZED"},401);
    const parsed=input.safeParse(await readBody(request));if(!parsed.success)return json({error:"INVALID_INPUT"},400);
    const {error:saveError}=await supabase.from("categories").insert({...parsed.data,user_id:user.id});
    return saveError&&saveError.code!=="23505"?json({error:"SAVE_FAILED"},400):json({ok:true});
  }catch{return json({error:"INVALID_REQUEST"},400);}
}
