import {it,expect} from 'vitest';
import {summarize,walletBalances} from '@/lib/finance/engine';
import {buildReport} from '@/lib/finance/reports';
import type {Entry,Wallet} from '@/lib/finance/types';
it('reconciles 100 deterministic independent ledger models and reports (10000 entries)',()=>{
 let seed=20261127;
 const random=(n:number)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
 for(let sample=0;sample<100;sample++){
  const wallets:Wallet[]=Array.from({length:3},(_,i)=>({id:`wallet-${i}`,name:`Wallet ${i}`,type:'cash',currency:'MMK',opening_balance:'100000',include_in_total:true,archived:false,color:'#7567F8',version:1}));
  const expected=[BigInt(100000),BigInt(100000),BigInt(100000)],entries:Entry[]=[];
  let income=BigInt(0),expense=BigInt(0),adjustment=BigInt(0);
  for(let i=0;i<100;i++){
   const kind=(['income','expense','transfer','adjustment'] as const)[random(4)],wallet=random(3),destination=(wallet+1+random(2))%3;
   const amount=BigInt(random(99999)+1)*(kind==='adjustment'&&random(2)===0?-BigInt(1):BigInt(1));
   entries.push({id:`${sample}-${i}`,wallet_id:wallets[wallet].id,destination_wallet_id:kind==='transfer'?wallets[destination].id:null,category_id:kind==='income'?'salary':kind==='expense'?'food':null,refund_of:null,kind,amount:String(amount),description:'Audit fixture',notes:'',occurred_on:`2026-11-${String(1+random(27)).padStart(2,'0')}`,version:1});
   if(kind==='transfer'){expected[wallet]-=amount;expected[destination]+=amount;}
   else if(kind==='expense'){expected[wallet]-=amount;expense+=amount;}
   else{expected[wallet]+=amount;if(kind==='income')income+=amount;else adjustment+=amount;}
  }
  const snapshot={wallets,transactions:entries,categories:[]},balances=walletBalances(wallets,entries,'2026-11-27');
  for(let i=0;i<3;i++)expect(balances.get(wallets[i].id)).toBe(expected[i]);
  const summary=summarize(snapshot,'2026-11-27'),report=buildReport(snapshot,{from:'2026-11-01',to:'2026-11-27',wallet:'',group:'week'});
  expect(BigInt(summary.total)).toBe(BigInt(300000)+income-expense+adjustment);
  expect(summary.income).toBe(String(income));expect(summary.expense).toBe(String(expense));
  expect(report.totals.income).toBe(summary.income);expect(report.totals.expense).toBe(summary.expense);
  expect(report.series.reduce((n,p)=>n+BigInt(p.expense),BigInt(0))).toBe(expense);
 }
});
