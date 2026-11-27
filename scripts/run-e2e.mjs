import {spawnSync} from "node:child_process";
// Isolated build: real local keys never enter credential-free browser tests.
const env={...process.env,MONEY_MM_E2E_BUILD:"1",NEXT_PUBLIC_SUPABASE_URL:"",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"",NEXT_PUBLIC_SUPABASE_ANON_KEY:"",NEXT_PUBLIC_GOOGLE_AUTH_ENABLED:"false"};
for(const args of [["prepare:ocr"],["exec","next","build"],["exec","playwright","test"]]){
  const result=spawnSync("pnpm",args,{env,stdio:"inherit"});
  if(result.status!==0)process.exit(result.status??1);
}
