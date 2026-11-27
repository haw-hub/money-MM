import {addDays,money,summarize,dailyAllowance,planningDays,localDate} from './engine';
import type {Snapshot,Protection} from './types';
export type PlanKind='budget'|'reservation'|'goal'|'bill'|'rule';
export interface Plan {id:string;kind:PlanKind;name:string;amount:string;wallet_id:string|null;category_id:string|null;funding_id:string|null;due_on:string;next_on:string;frequency:'daily'|'weekly'|'monthly'|'yearly'|'custom';interval_days?:number;notes?:string;priority?:'low'|'normal'|'high';entry_kind:'income'|'expense';active:boolean;version:number}
export interface Fund {id:string;wallet_id:string;amount:string;version:number}
export interface Occurrence {item_id:string;transaction_id:string;occurred_on:string}
export interface PlanningSnapshot extends Snapshot {plans:Plan[];funds:Fund[];occurrences:Occurrence[];reads:string[];spending_until?:string|null;timezone?:string;expected_income?:string;contributions?:{funding_id:string;amount:string;created_at:string}[]}
export function planningSummary(snapshot:PlanningSnapshot,today:string,salaryDay:number|null=null){
 return calculatePlanning(snapshot,today,salaryDay,true);
}
function calculatePlanning(snapshot:PlanningSnapshot,today:string,salaryDay:number|null,reconstruct:boolean){
 const active=snapshot.plans.filter(p=>p.active), transactions=new Map(snapshot.transactions.filter(t=>t.occurred_on<=today).map(t=>[t.id,t]));
 const billNet=(plan:Plan)=>snapshot.occurrences.filter(o=>o.item_id===plan.id).reduce((sum,o)=>{const tx=transactions.get(o.transaction_id);if(!tx)return sum;return sum+money(tx.amount)-snapshot.transactions.filter(t=>t.refund_of===tx.id&&t.occurred_on<=today).reduce((a,t)=>a+money(t.amount),BigInt(0));},BigInt(0));
 const released=new Map<string,bigint>();
 // Paid bills consume earmarked funds once. Refunds/deletes restore protection.
 for(const p of snapshot.plans.filter(p=>['bill','reservation'].includes(p.kind)&&p.funding_id))released.set(p.funding_id!, (released.get(p.funding_id!)??BigInt(0))+billNet(p));
 const remainingFunds=new Map(snapshot.funds.map(f=>[f.id,{...f,amount:(money(f.amount)>(released.get(f.id)??BigInt(0))?money(f.amount)-(released.get(f.id)??BigInt(0)):BigInt(0)).toString()}]));
 const protections:Protection[]=[];
 for(const plan of active.filter(p=>['goal','reservation','bill'].includes(p.kind)&&p.funding_id)){
  const fund=remainingFunds.get(plan.funding_id!);if(!fund)throw new Error('Missing funding pot');
  protections.push({funding_id:fund.id,wallet_id:fund.wallet_id,amount:fund.amount});
 }
 const summary=summarize(snapshot,today,salaryDay,protections);
 // Earmarks can become underfunded after spending. Never present a goal as
 // funded with money that its wallet no longer holds. Distinct pots get a
 // deterministic UUID order for backing; shared references reuse the same pot.
 const activeFunds=new Set(protections.map(p=>p.funding_id));
 const backing=new Map(Object.entries(summary.balances).map(([id,value])=>[id,money(value)>BigInt(0)?money(value):BigInt(0)]));
 const backedFunds=new Map<string,string>();let fundingShortfall=BigInt(0);
 for(const f of [...remainingFunds.values()].filter(f=>activeFunds.has(f.id)).sort((a,b)=>a.id.localeCompare(b.id))){
  const available=backing.get(f.wallet_id)??BigInt(0),required=money(f.amount),backed=required<available?required:available;
  backedFunds.set(f.id,backed.toString());backing.set(f.wallet_id,available-backed);fundingShortfall+=required-backed;
 }
 if(fundingShortfall>money(summary.shortfall))summary.shortfall=fundingShortfall.toString();
 if(reconstruct){
  const before=calculatePlanning({...snapshot,transactions:snapshot.transactions.filter(t=>t.occurred_on!==today||!['expense','refund'].includes(t.kind))},today,salaryDay,false).summary;
  const horizon=snapshot.spending_until&&snapshot.spending_until>=today?Math.round((Date.parse(snapshot.spending_until)-Date.parse(today))/86400000)+1:planningDays(today,salaryDay);
  summary.daily=dailyAllowance(money(summary.spendable),money(before.spendable)-money(summary.spendable),horizon);
 }
 const budgets=active.filter(p=>p.kind==='budget'&&p.due_on.slice(0,7)===today.slice(0,7)).map(p=>{
  const spent=snapshot.transactions.filter(t=>t.occurred_on<=today&&t.occurred_on.slice(0,7)===today.slice(0,7)&&(!p.category_id||t.category_id===p.category_id)).reduce((sum,t)=>sum+(t.kind==='expense'?money(t.amount):t.kind==='refund'?-money(t.amount):BigInt(0)),BigInt(0));
  const monthStart=`${today.slice(0,7)}-01`,previousEnd=addDays(monthStart,-1);
  const previous=snapshot.transactions.filter(t=>t.occurred_on.slice(0,7)===previousEnd.slice(0,7)&&(!p.category_id||t.category_id===p.category_id)).reduce((sum,t)=>sum+(t.kind==='expense'?money(t.amount):t.kind==='refund'?-money(t.amount):BigInt(0)),BigInt(0));
  return {...p,spent:spent.toString(),remaining:(money(p.amount)-spent).toString(),previous:previous.toString()};
 });
 const goals=active.filter(p=>p.kind==='goal').map(p=>{
  const funded=backedFunds.get(p.funding_id??'')??'0',remaining=money(p.amount)>money(funded)?money(p.amount)-money(funded):BigInt(0);
  const months=Math.max(1,(Number(p.due_on.slice(0,4))-Number(today.slice(0,4)))*12+Number(p.due_on.slice(5,7))-Number(today.slice(5,7))+1);
  const monthly=(remaining+BigInt(months)-BigInt(1))/BigInt(months);
  // Projection uses observed net allocations over the last 30 local days, not salary estimates.
  const observed=(snapshot.contributions??[]).filter(c=>{const day=localDate(new Date(c.created_at),snapshot.timezone??'Asia/Yangon');return c.funding_id===p.funding_id&&day>=addDays(today,-29)&&day<=today;}).reduce((sum,c)=>sum+money(c.amount),BigInt(0));
  const projectedDays=observed>BigInt(0)?(remaining*BigInt(30)+observed-BigInt(1))/observed:null;
  return {...p,funded,remaining:remaining.toString(),requiredMonthly:monthly.toString(),estimatedCompletion:remaining===BigInt(0)?today:projectedDays!==null&&projectedDays<=BigInt(365000)?addDays(today,Number(projectedDays)):null};
 });
 const bills=active.filter(p=>['bill','reservation'].includes(p.kind)).map(p=>({...p,paid:billNet(p).toString(),recorded:snapshot.occurrences.some(o=>o.item_id===p.id),remaining:(money(p.amount)-billNet(p)).toString()}));
 const notifications:{key:string;kind:'budget'|'bill'|'rule'|'shortfall'|'goal'|'reservation';name:string}[]=[];
 for(const b of budgets)if(money(b.spent)*BigInt(100)>=money(b.amount)*BigInt(80))notifications.push({key:`budget:${b.id}:${today.slice(0,7)}:${money(b.remaining)<BigInt(0)?'over':'80'}`,kind:'budget',name:b.name});
 for(const b of bills)if(money(b.remaining)>BigInt(0)&&b.due_on<=addDays(today,7))notifications.push({key:`bill:${b.id}:${b.due_on}`,kind:b.kind==='reservation'?'reservation':'bill',name:b.name});
 for(const p of active.filter(p=>p.kind==='rule'&&p.next_on<=today))notifications.push({key:`rule:${p.id}:${p.next_on}`,kind:'rule',name:p.name});
 for(const g of goals)if(money(g.funded)>=money(g.amount))notifications.push({key:`goal:${g.id}:complete`,kind:'goal',name:g.name});
 if(money(summary.shortfall)>BigInt(0))notifications.push({key:`shortfall:${today}`,kind:'shortfall',name:summary.shortfall});
 const allocated=budgets.filter(b=>b.category_id).reduce((sum,b)=>sum+money(b.amount),BigInt(0));
 return {summary,budgets,goals,bills,fundingShortfall:fundingShortfall.toString(),backedFunds:Object.fromEntries(backedFunds),allocated:allocated.toString(),overExpected:allocated>money(snapshot.expected_income??'0'),remainingFunds:Object.fromEntries(remainingFunds),notifications:notifications.filter(n=>!snapshot.reads.includes(n.key))};
}
