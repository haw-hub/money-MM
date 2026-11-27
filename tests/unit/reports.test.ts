import {describe,it,expect} from 'vitest';
import {buildReport,calendarMonth,monthRange,reportRange} from '@/lib/finance/reports';
import {recordsCsv} from '@/lib/finance/records';
import type {PlanningSnapshot,Plan} from '@/lib/finance/planning';
import type {Entry} from '@/lib/finance/types';
const w='w',other='other';
const snapshot:PlanningSnapshot={wallets:[{id:w,name:'Cash',type:'cash',currency:'MMK',opening_balance:'900000000000000000',include_in_total:true,archived:false,color:'#7567F8',version:1},{id:other,name:'Savings',type:'savings',currency:'MMK',opening_balance:'0',include_in_total:false,archived:true,color:'#7567F8',version:1}],categories:[{id:'food',name:'စားသောက်စရိတ်',type:'expense'}],transactions:[],plans:[],funds:[],occurrences:[],reads:[]};
const tx=(kind:Entry['kind'],amount:string,date='2026-11-27',extra:Partial<Entry>={}):Entry=>({id:`${kind}-${date}`,kind,amount,occurred_on:date,wallet_id:w,destination_wallet_id:null,category_id:'food',refund_of:null,description:'နေ့လယ်စာ',notes:'',version:1,...extra});
const filter={from:'2026-11-01',to:'2026-11-30',wallet:'',group:'day' as const};
const plan=(extra:Partial<Plan>={}):Plan=>({id:'p',kind:'rule',name:'Rent',amount:'1000',wallet_id:w,category_id:'food',funding_id:null,due_on:'2024-01-31',next_on:'2024-01-31',frequency:'monthly',entry_kind:'expense',active:true,version:1,...extra});
describe('exact reports',()=>{
 it('never counts opening balances, transfers or adjustments as income or spending',()=>{
  const s={...snapshot,transactions:[tx('income','10000'),tx('expense','5000'),tx('refund','2000'),tx('transfer','4000','2026-11-27',{destination_wallet_id:other}),tx('adjustment','-300')]};
  const r=buildReport(s,filter);expect(r.totals).toEqual({income:'10000',grossExpense:'5000',refunds:'2000',expense:'3000',net:'7000',transfers:'4000',adjustments:'-300',count:5});expect(r.categories[0].amount).toBe('3000');
 });
 it('retains negative expenses for prior-period refunds in the refund month',()=>{
  const r=buildReport({...snapshot,transactions:[tx('expense','9000','2026-10-01'),tx('refund','3000','2026-11-01',{refund_of:'old'})]},filter);expect(r.totals.expense).toBe('-3000');expect(r.totals.income).toBe('0');expect(r.series[0].expense).toBe('-3000');
 });
 it('keeps huge totals exact above the Number precision boundary',()=>{const r=buildReport({...snapshot,transactions:[tx('income','9007199254740993'),tx('income','10','2026-11-26')]},filter);expect(r.totals.income).toBe('9007199254741003');});
 it('filters both transfer endpoints but exports each transfer only once',()=>{const r=buildReport({...snapshot,transactions:[tx('transfer','500','2026-11-20',{destination_wallet_id:other}),tx('expense','30')]},{...filter,wallet:other});expect(r.entries).toHaveLength(1);expect(r.totals.expense).toBe('0');expect(r.totals.transfers).toBe('500');});
 it('includes excluded/archived wallets in all-wallet reporting',()=>{expect(buildReport({...snapshot,transactions:[tx('expense','100','2026-11-20',{wallet_id:other})]},filter).totals.expense).toBe('100');});
 it('compares an explicitly labeled equal-length previous period',()=>{const r=buildReport({...snapshot,transactions:[tx('expense','100','2026-10-10'),tx('expense','200','2026-11-10')]},filter);expect(r.previousFrom).toBe('2026-10-02');expect(r.previousTo).toBe('2026-10-31');expect(r.expenseChange).toBe('100');});
 it.each(['day','week','month'] as const)('group %s conserves net amounts and fills empty periods',group=>{const r=buildReport({...snapshot,transactions:[tx('expense','101','2026-11-30'),tx('refund','50','2026-11-01')]},{...filter,group});expect(r.series.reduce((s,p)=>s+BigInt(p.expense),BigInt(0))).toBe(BigInt(51));expect(r.series.length).toBe(group==='day'?30:group==='week'?5:1);});
 it('validates reversed, invalid and excessive ranges and unknown wallets',()=>{for(const [a,b] of [['2026-02-30','2026-03-01'],['2026-11-10','2026-11-01'],['2025-01-01','2026-11-01']])expect(()=>reportRange(a,b)).toThrow();expect(()=>buildReport(snapshot,{...filter,wallet:'forged'})).toThrow('UNKNOWN_WALLET');});
 it('accepts leap years and inclusive single-day periods',()=>{expect(monthRange('2024-02')).toEqual({from:'2024-02-01',to:'2024-02-29'});expect(reportRange('2024-02-29','2024-02-29')).toBe(1);});
 it('exports exact UTF-8 values and blocks formula injection in user strings',()=>{const csv=recordsCsv([tx('expense','12345','2026-11-27',{description:'=WEBSERVICE("evil")',notes:'စားသောက်'})],new Map([[w,'Cash']]),new Map([['food','Food']]));expect(csv.startsWith('\uFEFF')).toBe(true);expect(csv).toContain('"12345"');expect(csv).toContain("'=WEBSERVICE");expect(csv).toContain('စားသောက်');});
});
describe('read-only calendar',()=>{
 it('uses stable business dates and separates actual from scheduled totals',()=>{const c=calendarMonth({...snapshot,transactions:[tx('expense','500','2026-11-30')],plans:[plan({kind:'bill',due_on:'2026-11-30'})]},'2026-11');expect(c.offset).toBe(0);expect(c.days[29].totals.expense).toBe('500');expect(c.days[29].planned).toHaveLength(1);expect(c.days).toHaveLength(30);});
 it('clamps monthly anchors and restores original day in longer months',()=>{const s={...snapshot,plans:[plan()]};expect(calendarMonth(s,'2024-02').days[28].planned).toHaveLength(1);expect(calendarMonth(s,'2024-03').days[30].planned).toHaveLength(1);});
 it('recovers leap-day yearly rules and respects next date/occurrence tombstones',()=>{const p=plan({due_on:'2024-02-29',next_on:'2025-02-01',frequency:'yearly'});expect(calendarMonth({...snapshot,plans:[p]},'2025-02').days[27].planned).toHaveLength(1);expect(calendarMonth({...snapshot,plans:[p]},'2028-02').days[28].planned).toHaveLength(1);expect(calendarMonth({...snapshot,plans:[p],occurrences:[{item_id:p.id,transaction_id:'gone',occurred_on:'2025-02-28'}]},'2025-02').days[27].planned).toHaveLength(0);});
 it.each([['daily',30],['weekly',5],['custom',10]] as const)('shows %s suggestions without creating transactions', (frequency,count)=>{const s={...snapshot,plans:[plan({frequency,due_on:'2026-11-01',next_on:'2026-11-01',interval_days:3})]};const c=calendarMonth(s,'2026-11');expect(c.days.flatMap(d=>d.planned)).toHaveLength(count);expect(c.days.flatMap(d=>d.entries)).toHaveLength(0);expect(s.transactions).toHaveLength(0);});
 it('hides paused, previously recorded payments, and wrong-wallet plans',()=>{const s={...snapshot,plans:[plan({active:false}),plan({id:'b',kind:'bill',due_on:'2026-11-01'}),plan({id:'c',kind:'goal',wallet_id:other,due_on:'2026-11-01'})],occurrences:[{item_id:'b',transaction_id:'paid',occurred_on:'2026-11-01'}]};expect(calendarMonth(s,'2026-11',w).days.flatMap(d=>d.planned)).toHaveLength(0);});
});
