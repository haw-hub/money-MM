'use client';
import type {CommandAction} from '@/lib/ai/command-contracts';
export interface CommandDraft {id:string;actions:CommandAction[];summaries:string[];assumptions:string[]}
export function CommandPreview({draft,my,busy,uncertain,onConfirm,onCancel,onRetry}:{draft:CommandDraft;my:boolean;busy:boolean;uncertain:boolean;onConfirm:()=>void;onCancel:()=>void;onRetry:()=>void}){
 return <section className="card ai-preview"><h2>{my?'ပြောင်းမယ့်စာရင်းကို စစ်ပေးပါ':'Review proposed changes'}</h2><p>{my?'အောက်မှာ ပြထားတာကိုပဲ ပြောင်းပါမယ်။ မသိမ်းရသေးပါဘူး။ မမှန်ရင် ပယ်ဖျက်ပြီး ပြန်ရေးပြောနိုင်ပါတယ်။':'Only the changes shown below will be applied. Nothing is saved yet. Discard and rephrase to change them.'}</p>
 {draft.summaries.map((s,i)=><article className="ai-message" key={i}><p>{s}</p></article>)}
 {!!draft.assumptions.length&&<details open><summary>{my?'အလိုအလျောက် ရွေးပေးထားတာများ':'Defaults used'}</summary>{draft.assumptions.map(a=><p key={a}>{a}</p>)}</details>}
 <p className="finance-help">{my?'ဘဏ်ကနေ ငွေတကယ်မလွှဲပါဘူး။ ငွေစာရင်းကိုပဲ ပြင်ပေးမှာပါ။ ဖျက်တာနဲ့ စုငွေပြောင်းတာကိုပါ အတည်ပြုပြီးမှ လုပ်ပါမယ်။':'Bookkeeping only, not a bank payment. Deletions and savings moves also require confirmation.'}</p>
 <div className="dialog-actions"><button className="secondary-button" disabled={busy||uncertain} onClick={onCancel}>{my?'မလုပ်တော့ပါ':'Discard changes'}</button><button className="primary-button" disabled={busy} onClick={uncertain?onRetry:onConfirm}>{busy?(my?'သိမ်းနေသည်…':'Saving…'):uncertain?(my?'မူလတောင်းဆိုချက် ပြန်ပို့ရန်':'Retry identical request'):(my?'အတည်ပြုပြီး လုပ်မည်':'Confirm changes')}</button>{uncertain&&<button className="secondary-button" disabled={busy} onClick={()=>window.location.reload()}>{my?'စာရင်းပြန်ဖွင့်စစ်ရန်':'Reload to inspect'}</button>}</div></section>;
}
