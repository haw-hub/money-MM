import {addDays,money,validDay} from './engine';
import type {Entry,Snapshot} from './types';
import type {Plan,PlanningSnapshot} from './planning';
export interface ReportFilter {from:string;to:string;wallet:string;group:'day'|'week'|'month'}
export function reportRange(from:string,to:string){
 if(!validDay(from)||!validDay(to)||from<'1900-01-01'||to<from)throw new Error('INVALID_REPORT_RANGE');
 const days=Math.round((Date.parse(to)-Date.parse(from))/86400000)+1;
 if(days>366)throw new Error('REPORT_RANGE_TOO_LONG');
 return days;
}
export function monthRange(month:string){
 const from=`${month}-01`;if(!validDay(from)||from<'1900-01-01')throw new Error('INVALID_REPORT_RANGE');
 const d=new Date(`${from}T00:00:00Z`);d.setUTCMonth(d.getUTCMonth()+1);
 return {from,to:addDays(d.toISOString().slice(0,10),-1)};
}
const empty=()=>({income:BigInt(0),grossExpense:BigInt(0),refunds:BigInt(0),expense:BigInt(0),net:BigInt(0),transfers:BigInt(0),adjustments:BigInt(0),count:0});
type Totals=ReturnType<typeof empty>;
function accumulate(t:Totals,tx:Entry){
 const amount=money(tx.amount);t.count++;
 if(tx.kind==='income')t.income+=amount;
 if(tx.kind==='expense')t.grossExpense+=amount;
 if(tx.kind==='refund')t.refunds+=amount;
 if(tx.kind==='transfer')t.transfers+=amount;
 if(tx.kind==='adjustment')t.adjustments+=amount;
 t.expense=t.grossExpense-t.refunds;t.net=t.income-t.expense;
}
function serialize(t:Totals){return {income:String(t.income),grossExpense:String(t.grossExpense),refunds:String(t.refunds),expense:String(t.expense),net:String(t.net),transfers:String(t.transfers),adjustments:String(t.adjustments),count:t.count};}
export function buildReport(snapshot:Snapshot,filter:ReportFilter){
 const length=reportRange(filter.from,filter.to);
 if(filter.wallet&&!snapshot.wallets.some(w=>w.id===filter.wallet))throw new Error('UNKNOWN_WALLET');
 const previousTo=addDays(filter.from,-1),previousFrom=addDays(previousTo,1-length);
 const selected=snapshot.transactions.filter(t=>!filter.wallet||t.wallet_id===filter.wallet||t.destination_wallet_id===filter.wallet);
 const entries:Entry[]=[],totals=empty(),previous=empty();
 const buckets=new Map<string,Totals>(),categories=new Map<string,bigint>();
 function bucket(day:string){return filter.group==='month'?day.slice(0,7):filter.group==='week'?addDays(filter.from,Math.floor((Date.parse(day)-Date.parse(filter.from))/86400000/7)*7):day;}
 for(let i=0;i<length;i++){const key=bucket(addDays(filter.from,i));if(!buckets.has(key))buckets.set(key,empty());}
 for(const t of selected){
  if(t.occurred_on>=previousFrom&&t.occurred_on<=previousTo)accumulate(previous,t);
  if(t.occurred_on<filter.from||t.occurred_on>filter.to)continue;
  entries.push(t);accumulate(totals,t);accumulate(buckets.get(bucket(t.occurred_on))!,t);
  if(t.kind==='expense'||t.kind==='refund'){const key=t.category_id??'';categories.set(key,(categories.get(key)??BigInt(0))+(t.kind==='expense'?money(t.amount):-money(t.amount)));}
 }
 entries.sort((a,b)=>b.occurred_on.localeCompare(a.occurred_on)||a.id.localeCompare(b.id));
 return {totals:serialize(totals),previous:serialize(previous),previousFrom,previousTo,entries,
  expenseChange:String(totals.expense-previous.expense),series:[...buckets].map(([date,t])=>({date,...serialize(t)})),
  categories:[...categories].map(([id,amount])=>({id,amount:String(amount),name:snapshot.categories.find(c=>c.id===id)?.name??'—'})).sort((a,b)=>money(a.amount)>money(b.amount)?-1:money(a.amount)<money(b.amount)?1:a.id.localeCompare(b.id))};
}
function scheduled(p:Plan,day:string){
 if(day<p.due_on||day<p.next_on)return false;
 const [y,m,d]=day.split('-').map(Number),[ay,am,ad]=p.due_on.split('-').map(Number);
 const diff=Math.round((Date.parse(day)-Date.parse(p.due_on))/86400000);
 if(p.frequency==='daily')return true;
 if(p.frequency==='weekly')return diff%7===0;
 if(p.frequency==='custom')return diff%Math.max(1,p.interval_days??1)===0;
 const clamped=Math.min(ad,new Date(Date.UTC(y,m,0)).getUTCDate());
 return d===clamped&&(p.frequency==='monthly'||m===am&&y>=ay);
}
export function calendarMonth(snapshot:PlanningSnapshot,month:string,wallet=''){
 const {from,to}=monthRange(month),days=reportRange(from,to);
 const actual=new Map<string,Entry[]>();
 for(const tx of snapshot.transactions){if(tx.occurred_on<from||tx.occurred_on>to||wallet&&tx.wallet_id!==wallet&&tx.destination_wallet_id!==wallet)continue;const rows=actual.get(tx.occurred_on)??[];rows.push(tx);actual.set(tx.occurred_on,rows);}
 const plans=snapshot.plans.filter(p=>p.active&&(!wallet||p.wallet_id===wallet)&&['bill','reservation','goal','rule'].includes(p.kind));
 const seen=new Set(snapshot.occurrences.map(o=>`${o.item_id}:${o.occurred_on}`));
 const payments=new Set(snapshot.occurrences.map(o=>o.item_id));
 return {offset:new Date(`${from}T00:00:00Z`).getUTCDay(),days:Array.from({length:days},(_,i)=>{
  const date=addDays(from,i),entries=(actual.get(date)??[]).sort((a,b)=>a.id.localeCompare(b.id)),t=empty();for(const tx of entries)accumulate(t,tx);
  const scheduledPlans=plans.filter(p=>p.kind==='rule'?scheduled(p,date)&&!seen.has(`${p.id}:${date}`):p.due_on===date&&(p.kind==='goal'||!payments.has(p.id)));
  return {date,entries,planned:scheduledPlans,totals:serialize(t)};
 })};
}
