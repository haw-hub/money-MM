"use client";
import {useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {X} from "lucide-react";
import {mutationSchema} from "@/lib/validation/finance";
import type {Entry,Kind,Snapshot,Wallet} from "@/lib/finance/types";
import {formatMoney} from "@/lib/finance/engine";
import {categoryLabel} from "@/lib/finance/category-label";
import {errorLabel,kindLabel,type FinanceLabels} from "./copy";

export type Editor={mode:"entry";kind:Kind;entry?:Entry;duplicate?:boolean}|{mode:"wallet";wallet?:Wallet}|{mode:"delete";entry:Entry}|{mode:"wallet.delete";wallet:Wallet}|{mode:"archive";wallet:Wallet}|{mode:"category"};
export function FinanceEditor({editor,snapshot,t,today,my,onClose,onSaved}:{editor:Editor;snapshot:Snapshot;t:FinanceLabels;today:string;my:boolean;onClose:()=>void;onSaved:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);const router=useRouter();
  const [kind,setKind]=useState(editor.mode==="entry"?editor.kind:"expense");
  const [error,setError]=useState("");const [busy,setBusy]=useState(false);const [uncertain,setUncertain]=useState(false);
  const requestKey=useRef(crypto.randomUUID());const pending=useRef<{operation:string;payload:unknown;request_key:string}|null>(null);
  useEffect(()=>{const element=dialog.current;element?.showModal();return()=>element?.close();},[]);
  const old=editor.mode==="entry"?editor.entry:undefined;
  const wallet=editor.mode==="wallet"?editor.wallet:undefined;
  const available=snapshot.wallets.filter(w=>!w.archived);
  const [refundId,setRefundId]=useState(old?.refund_of??(editor.mode==="entry"&&editor.kind==="refund"&&old?.kind==="expense"?old.id:""));
  const refund=snapshot.transactions.find(tx=>tx.id===refundId);
  const categories=snapshot.categories.filter(c=>c.type===(kind==="income"?"income":"expense"));
  const title=editor.mode==="wallet"?(wallet?t.editWallet:t.addWallet):editor.mode==="archive"?(editor.wallet.archived?t.restore:t.archive):editor.mode.includes("delete")?t.confirm:editor.mode==="category"?t.categoryAdd:kindLabel(kind,t);
  async function send(body:{operation:string;payload:unknown;request_key:string}){
    setBusy(true);setError("");
    try{
      const response=await fetch("/api/finance",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const result=await response.json();
      if(!response.ok){setUncertain(false);setError(errorLabel(result.error,my,t.failed));return;}
      router.refresh();onSaved();
    }catch{setUncertain(true);setError(t.uncertain);}
    finally{setBusy(false);}
  }
  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;
    const data=new FormData(event.currentTarget);const value=(name:string)=>String(data.get(name)??"");
    if(editor.mode==="category"){
      setBusy(true);setError("");try{const response=await fetch("/api/categories",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:value("name"),type:value("categoryType")})});if(!response.ok){setError(t.failed);return;}router.refresh();onSaved();}catch{setError(t.failed);}finally{setBusy(false);}return;
    }
    let operation:string,payload:unknown;
    if(editor.mode==="wallet"){
      operation=wallet?"wallet.update":"wallet.create";
      payload={...(wallet?{id:wallet.id,version:wallet.version}:{}),name:value("name"),type:value("walletType"),opening_balance:wallet?.opening_balance??value("opening_balance"),include_in_total:data.get("include_in_total")==="on",color:value("color")};
    }else if(editor.mode==="entry"){
      operation="entry.save";const editing=!!old&&!editor.duplicate;
      payload={...(editing?{id:old.id,version:old.version}:{}),kind,wallet_id:value("wallet_id"),destination_wallet_id:kind==="transfer"?value("destination_wallet_id"):null,category_id:["income","expense","refund"].includes(kind)?kind==="refund"?refund?.category_id??null:value("category_id"):null,refund_of:kind==="refund"?refundId:null,amount:value("amount"),description:value("description"),notes:value("notes"),occurred_on:value("occurred_on")};
    }else if(editor.mode==="archive"){
      operation="wallet.archive";payload={id:editor.wallet.id,version:editor.wallet.version,archived:!editor.wallet.archived};
    }else{operation=editor.mode==="delete"?"entry.delete":"wallet.delete";const item=editor.mode==="delete"?editor.entry:editor.wallet;payload={id:item.id,version:item.version};}
    const body={operation,payload,request_key:requestKey.current};
    const parsed=mutationSchema.safeParse(body);if(!parsed.success){setError(t.invalid);return;}
    pending.current=body;await send(body);
  }
  const amount=old?.amount??"";
  return <dialog ref={dialog} className="finance-dialog" onCancel={event=>{event.preventDefault();if(!busy&&!uncertain)onClose();}} aria-labelledby="finance-dialog-title"><div className="dialog-heading"><h2 id="finance-dialog-title">{title}</h2><button className="icon-button" aria-label={t.close} disabled={busy||uncertain} onClick={onClose}><X size={20}/></button></div>
    <form onSubmit={submit}><fieldset disabled={busy||uncertain} className="dialog-fields">
      {editor.mode==="wallet"&&<><label className="field">{t.name}<input name="name" required maxLength={60} defaultValue={wallet?.name}/></label><label className="field">{t.walletType}<select name="walletType" defaultValue={wallet?.type??"cash"}>{["cash","mobile","bank","savings","other"].map((type,i)=><option value={type} key={type}>{my?["ငွေသား","မိုဘိုင်းပိုက်ဆံအိတ်","ဘဏ်","စုငွေ","အခြား"][i]:type}</option>)}</select></label>{wallet?<p className="account-muted">{t.noEditOpening}</p>:<label className="field">{t.opening}<input name="opening_balance" required defaultValue="0" inputMode="numeric" pattern="[0-9]+"/></label>}<label className="check-field"><input type="checkbox" name="include_in_total" defaultChecked={wallet?.include_in_total??true}/>{t.included}</label><label className="field">{t.color}<input name="color" type="color" defaultValue={wallet?.color??"#7567F8"}/></label></>}
      {editor.mode==="entry"&&<>
        <label className="field">{t.type}<select value={kind} disabled={!!old&&!editor.duplicate} onChange={event=>setKind(event.target.value as Kind)}>{(["income","expense","transfer","refund","adjustment"] as Kind[]).map(type=><option key={type} value={type}>{kindLabel(type,t)}</option>)}</select></label>
        {kind==="refund"&&<><p className="finance-note">{t.refundNote}</p><label className="field">{t.original}<select required value={refundId} onChange={event=>setRefundId(event.target.value)}><option value="">—</option>{snapshot.transactions.filter(tx=>tx.kind==="expense").map(tx=><option key={tx.id} value={tx.id}>{tx.description} · {formatMoney(tx.amount)} · {tx.occurred_on}</option>)}</select></label></>}
        <label className="field">{t.wallet}<select name="wallet_id" required defaultValue={old?.wallet_id??available[0]?.id??""}><option value="" disabled>—</option>{available.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
        {kind==="transfer"&&<p className="finance-note">{t.transferNote}</p>}
        {kind==="transfer"&&<label className="field">{t.destination}<select required name="destination_wallet_id" defaultValue={old?.destination_wallet_id??""}><option value="">—</option>{available.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}
        {["income","expense"].includes(kind)&&<label className="field">{t.category}<select name="category_id" required key={kind} defaultValue={old?.category_id??categories[0]?.id??""}><option value="">—</option>{categories.map(c=><option key={c.id} value={c.id}>{categoryLabel(c,my?"my":"en")}</option>)}</select></label>}
        {kind==="adjustment"&&<p className="finance-note">{t.reason}</p>}
        <label className="field">{t.amount}<input name="amount" required inputMode={kind==="adjustment"?"text":"numeric"} pattern={kind==="adjustment"?"-?[0-9]+":"[0-9]+"} defaultValue={amount}/></label>
        <label className="field">{t.description}<input name="description" required maxLength={140} defaultValue={old?.description}/></label>
        <label className="field">{t.date}<input type="date" required name="occurred_on" min="1900-01-01" max={today} defaultValue={editor.mode==="entry"&&editor.duplicate?today:old?.occurred_on??today}/><small>{t.noDateFuture}</small></label>
        <label className="field">{t.notes}<textarea name="notes" required={kind==="adjustment"} maxLength={1000} defaultValue={old?.notes}/></label>
      </>}
      {editor.mode==="category"&&<><label className="field">{t.name}<input name="name" maxLength={60} required/></label><label className="field">{t.type}<select name="categoryType"><option value="expense">{t.expenseType}</option><option value="income">{t.incomeType}</option></select></label></>}
      {editor.mode==="delete"&&<p>{t.confirmText} <strong>{editor.entry.description} · {formatMoney(editor.entry.amount)}</strong></p>}
      {editor.mode==="wallet.delete"&&<p>{t.walletDelete} <strong>{editor.wallet.name}</strong></p>}
      {editor.mode==="archive"&&<p>{editor.wallet.name} · {t.included}: {editor.wallet.include_in_total?"✓":"—"}</p>}
    </fieldset>
    {error&&<p className="form-message" role="alert">{error}</p>}
    {uncertain?<><button type="button" className="primary-button" disabled={busy} onClick={()=>pending.current&&void send(pending.current)}>{busy?t.saving:t.retry}</button><button type="button" className="secondary-button" onClick={()=>window.location.reload()}>{t.reload}</button></>:<div className="dialog-actions"><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>{t.cancel}</button><button className={editor.mode.includes("delete")?"danger-button":"primary-button"} disabled={busy}>{busy?t.saving:editor.mode.includes("delete")?t.confirm:t.save}</button></div>}
    </form>
  </dialog>;
}
