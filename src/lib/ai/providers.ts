import 'server-only';
import {z} from 'zod';
import type {ProviderName} from './contracts';
export interface AIProvider{readonly name:ProviderName;readonly model:string;generate(system:string,input:string,schema:Record<string,unknown>):Promise<unknown>}
export class ProviderError extends Error{constructor(public readonly transient:boolean,public readonly status?:number){super('AI_PROVIDER_UNAVAILABLE');}}
export function providerConfig(name:ProviderName,env:Record<string,string|undefined>=process.env){
 const prefix=name.toUpperCase(),key=env[`${prefix}_API_KEY`]?.trim(),model=env[`${prefix}_MODEL`]?.trim();
 if(!key||!model||env[`${prefix}_FREE_TIER_CONFIRMED`]!=='true'||!/^[a-zA-Z0-9_./-]{1,100}$/.test(model)||model.includes('..'))return null;
 return {key,model};
}
async function responseJson(response:Response){
 if(!response.ok){await response.body?.cancel();throw new ProviderError(response.status===429||response.status>=500,response.status);}
 const reader=response.body?.getReader();if(!reader)throw new ProviderError(false);
 const parts:Uint8Array[]=[];let size=0;
 while(true){const p=await reader.read();if(p.done)break;size+=p.value.length;if(size>100000){await reader.cancel();throw new ProviderError(false);}parts.push(p.value);}
 const bytes=new Uint8Array(size);let offset=0;for(const p of parts){bytes.set(p,offset);offset+=p.length;}
 try{return JSON.parse(new TextDecoder().decode(bytes));}catch{throw new ProviderError(false);}
}
export class GeminiProvider implements AIProvider{
 readonly name='gemini' as const;
 constructor(private key:string,readonly model:string){}
 async generate(system:string,input:string,schema:Record<string,unknown>){
  try{
   const result=await responseJson(await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`,{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':this.key},signal:AbortSignal.timeout(10000),cache:'no-store',body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:input}]}],generationConfig:{temperature:0,responseMimeType:'application/json',responseJsonSchema:schema,maxOutputTokens:4096}})}));
   const parsed=z.object({candidates:z.array(z.object({finishReason:z.literal('STOP'),content:z.object({parts:z.array(z.object({text:z.string().optional()}))})})).min(1)}).parse(result);
   return JSON.parse(parsed.candidates[0].content.parts.map(p=>p.text??'').join(''));
  }catch(error){if(error instanceof ProviderError)throw error;throw new ProviderError(error instanceof Error&&['TimeoutError','AbortError','TypeError'].includes(error.name));}
 }
}
export class GroqProvider implements AIProvider{
 readonly name='groq' as const;
 constructor(private key:string,readonly model:string){}
 async generate(system:string,input:string,schema:Record<string,unknown>){
  try{
   const result=await responseJson(await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${this.key}`},signal:AbortSignal.timeout(10000),cache:'no-store',body:JSON.stringify({model:this.model,messages:[{role:'system',content:system},{role:'user',content:input}],temperature:0,max_completion_tokens:4096,response_format:{type:'json_schema',json_schema:{name:'money_mm_response',strict:true,schema}}})}));
   const parsed=z.object({choices:z.array(z.object({finish_reason:z.literal('stop'),message:z.object({content:z.string()})})).min(1)}).parse(result);
   return JSON.parse(parsed.choices[0].message.content);
  }catch(error){if(error instanceof ProviderError)throw error;throw new ProviderError(error instanceof Error&&['TimeoutError','AbortError','TypeError'].includes(error.name));}
 }
}
export function createProvider(name:ProviderName):AIProvider|null{const config=providerConfig(name);return config?name==='gemini'?new GeminiProvider(config.key,config.model):new GroqProvider(config.key,config.model):null;}
// Current Gemini unpaid terms prohibit personal/sensitive inputs. Retain the
// adapter for contract tests/nonpersonal compatibility, not real finance calls.
export function financialProviderAllowed(name:ProviderName){return name==='groq';}
export function configuredProviders(){return (['gemini','groq'] as const).filter(p=>financialProviderAllowed(p)&&providerConfig(p));}
