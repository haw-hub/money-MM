import {describe,it,expect} from 'vitest';
import {resolveCommands,commandRevision,defaultCommandWallet} from '@/lib/ai/commands';
import {commandOutputSchema,type InterpretedCommand} from '@/lib/ai/command-contracts';
import {outputJsonSchema,contextFor} from '@/lib/ai/domain';
import {normalizeMyanmar} from '@/lib/ai/privacy';
import {planningSummary,type PlanningSnapshot,type Plan} from '@/lib/finance/planning';
const cash='10000000-0000-4000-8000-000000000001',food='10000000-0000-4000-8000-000000000002',saving='10000000-0000-4000-8000-000000000003',txid='10000000-0000-4000-8000-000000000004';
const snapshot:PlanningSnapshot={wallets:[{id:cash,name:'Cash',type:'cash',currency:'MMK',opening_balance:'200000',include_in_total:true,archived:false,color:'#7567F8',version:1}],categories:[{id:food,name:'Food & Drinks',type:'expense',is_default:true}],transactions:[],plans:[],funds:[],occurrences:[],reads:[]};
const cmd=(extra:Partial<InterpretedCommand>={}):InterpretedCommand=>({intent:'expense',amount:'5000',match_amount:null,wallet:null,destination:null,category:null,target:null,name:null,date:null,match_date:null,frequency:null,interval_days:null,wallet_type:null,...extra});
const raw=(extra:Partial<InterpretedCommand>={})=>({needs_clarification:false,question:'',commands:[cmd(extra)]});
const run=(text='add 5000 ks for food',extra:Partial<InterpretedCommand>={},s=snapshot,selected?:string)=>resolveCommands(raw(extra),s,'2026-11-29',normalizeMyanmar(text),'en',undefined,selected);
const entry={id:txid,version:1,kind:'expense' as const,wallet_id:cash,destination_wallet_id:null,category_id:food,refund_of:null,amount:'5000',description:'Lunch',notes:'private note',occurred_on:'2026-11-29'};
describe('low-friction app commands with explicit safe defaults',()=>{
 it.each(['add 5000 ks for food','စားဖို့ ၅၀၀၀ ကျပ် မှတ်ပေး'])('defaults %s to today, Food and Cash without asking questions',text=>{
  const r=run(text);expect(r.question).toBe('');expect(r.actions).toMatchObject([{operation:'entry.save',payload:{kind:'expense',amount:'5000',wallet_id:cash,category_id:food,occurred_on:'2026-11-29'}}]);expect(r.assumptions).toHaveLength(2);
 });
 it('only emits a proposal; the input snapshot is never changed',()=>{const before=JSON.stringify(snapshot);run();expect(JSON.stringify(snapshot)).toBe(before);expect(snapshot.transactions).toHaveLength(0);});
 it('uses the server-authorized selected wallet as a disclosed default',()=>{expect(defaultCommandWallet(snapshot,cash)?.id).toBe(cash);expect(defaultCommandWallet(snapshot,saving)).toBeUndefined();});
 it('rejects invented wallet names rather than silently using them',()=>expect(run('food 5000',{wallet:'Foreign'}).actions).toEqual([]));
 it('retains explicit yesterday and does not ask for missing dates',()=>expect(run('yesterday food 5000').actions).toMatchObject([{payload:{occurred_on:'2026-11-28'}}]));
 it('will not accept hallucinated amounts or dates',()=>{expect(run('food 5000',{amount:'9000'}).actions).toEqual([]);expect(run('food 5000',{date:'2026-11-27'}).actions).toEqual([]);});
 it('does not silently use today when an ambiguous date was specified',()=>expect(run('last week food 5000').actions).toEqual([]));
 it.each(['food 5000 USD','food 5000 JPY','food 50.5 MMK'])('blocks unsupported currency/fraction %s',text=>expect(()=>run(text)).toThrow('AI_CLARIFICATION_REQUIRED'));
 it('resolves default Burmese category aliases without renaming stored categories',()=>expect(run('စားဖို့ 5000',{category:'အစားအသောက်'}).actions).toMatchObject([{payload:{category_id:food}}]));
 it('clarifies genuinely ambiguous food categories rather than guessing',()=>expect(run('food 5000',{}, {...snapshot,categories:[...snapshot.categories,{id:saving,name:'Food',type:'expense'}]}).actions).toEqual([]));
 it('saving is a transfer proposal with a zero-opening savings wallet, not an expense',()=>{
  const r=run('I want to add 100000mmk as saving',{intent:'save',amount:'100000'});expect(r.actions).toMatchObject([{operation:'saving.deposit',payload:{wallet_id:cash,destination_wallet_id:null,amount:'100000'}}]);expect(r.summaries[0]).toContain('total assets and expenses do not change');
 });
 it('reuses a single existing savings wallet instead of making duplicate wallets',()=>{
  const s={...snapshot,wallets:[...snapshot.wallets,{...snapshot.wallets[0],id:saving,name:'Savings',type:'savings',opening_balance:'100000'}]};
  expect(run('save 100000',{intent:'save',amount:'100000'},s).actions).toMatchObject([{payload:{destination_wallet_id:saving}}]);
 });
 it('rejects underfunded or negative savings without proposing fictional money',()=>{expect(run('save 300000',{intent:'save',amount:'300000'}).actions).toEqual([]);expect(run('save -5000',{intent:'save',amount:'-5000'}).actions).toEqual([]);});
 it('requires a real savings intent even if the model proposes saving',()=>expect(run('food 5000',{intent:'save'}).actions).toEqual([]));
 it('releasing savings is an inverse transfer, not income',()=>{
  const s={...snapshot,wallets:[...snapshot.wallets,{...snapshot.wallets[0],id:saving,name:'Savings',type:'savings',opening_balance:'100000'}]};
  expect(run('release 5000 savings',{intent:'release_savings'},s).actions).toMatchObject([{operation:'entry.save',payload:{kind:'transfer',wallet_id:saving,destination_wallet_id:cash}}]);
 });
 it('a delete is a versioned proposal for one exact owned record',()=>{
  const r=run('delete food 5000',{intent:'delete_entry',amount:null,match_amount:'5000',category:'Food & Drinks'},{...snapshot,transactions:[entry]});expect(r.actions).toEqual([{operation:'entry.delete',payload:{id:txid,version:1}}]);
 });
 it('will never turn an add request into a deletion based on model output',()=>expect(run('food 5000',{intent:'delete_entry',match_amount:'5000'},{...snapshot,transactions:[entry]}).actions).toEqual([]));
 it('asks for a clickable local record choice only when several records really match',()=>{
  const s={...snapshot,transactions:[entry,{...entry,id:saving}]},c={intent:'delete_entry' as const,amount:null,match_amount:'5000'};
  expect(run('delete 5000',c,s).choices).toHaveLength(2);expect(run('delete 5000',c,s,txid).actions).toEqual([{operation:'entry.delete',payload:{id:txid,version:1}}]);
  expect(run('delete 5000',c,s,cash).actions).toEqual([]);
 });
 it('updates preserve exact original identity/version and unrelated fields',()=>expect(run('change Lunch from 5000 to 6000',{intent:'edit_entry',target:'Lunch',match_amount:'5000',amount:'6000'},{...snapshot,transactions:[entry]}).actions).toMatchObject([{operation:'entry.save',payload:{id:txid,version:1,amount:'6000',notes:'private note'}}]));
 it('command context does not send the ledger, notes, IDs, balances or plans to the provider',()=>{
  const s={...snapshot,transactions:[entry]},context=JSON.stringify(contextFor('command',s,planningSummary(s,'2026-11-29'),'2026-11-29'));
  for(const privateValue of [txid,cash,'private note','Lunch','200000','transactions','plans'])expect(context).not.toContain(privateValue);
 });
 it('revision is order-stable and changes with a transaction deletion or edit',()=>{const s={...snapshot,transactions:[entry]};expect(commandRevision(s)).not.toEqual(commandRevision(snapshot));expect(commandRevision(s)).not.toEqual(commandRevision({...s,transactions:[{...entry,version:2}]}));});
 it('provider contract has no arbitrary tool names/SQL and remains strict JSON',()=>{expect(outputJsonSchema('command')).toMatchObject({type:'object',additionalProperties:false});expect(commandOutputSchema.safeParse({...raw(),sql:'delete all'}).success).toBe(false);});
 it('malformed model money fails validation, not a BigInt exception',()=>{for(const amount of ['oops','50.5','', '1000000000001'])expect(commandOutputSchema.safeParse(raw({amount})).success).toBe(false);});
 it('does not default an explicitly requested next month to the current month',()=>expect(run('next month food budget 5000',{intent:'budget'}).actions).toEqual([]));
 it('normal or excluded Savings name collisions never propose a duplicate savings wallet',()=>expect(run('save 5000',{intent:'save'},{...snapshot,wallets:[...snapshot.wallets,{...snapshot.wallets[0],id:saving,name:'Savings',include_in_total:false}]}).actions).toEqual([]));
 it('empty unsupported responses produce a local question without a write',()=>expect(resolveCommands({needs_clarification:false,question:'',commands:[]},snapshot,'2026-11-29','navigate','en').actions).toEqual([]));
 const withBank={...snapshot,wallets:[...snapshot.wallets,{...snapshot.wallets[0],id:saving,name:'Bank',type:'bank'}]};
 it('a transfer resolves owned endpoints without reclassifying it as spending',()=>expect(run('transfer 5000 Cash to Bank',{intent:'transfer',wallet:'Cash',destination:'Bank'},withBank).actions).toMatchObject([{payload:{kind:'transfer',wallet_id:cash,destination_wallet_id:saving,category_id:null}}]));
 it('adjustments use a signed delta, not a target balance',()=>expect(run('adjust Cash by -5000',{intent:'adjust',amount:'-5000'}).actions).toMatchObject([{payload:{kind:'adjustment',amount:'-5000'}}]));
 it('does not mistake a requested target balance for a signed adjustment',()=>expect(run('adjust balance to 5000',{intent:'adjust'}).actions).toEqual([]));
 it('a deletion amount must match even if the provider places it in amount instead of match_amount',()=>expect(run('delete 6000',{intent:'delete_entry',amount:'6000'},{...snapshot,transactions:[entry]}).actions).toEqual([]));
 it('refunds link the original expense and category rather than creating income',()=>expect(run('refund Lunch 5000',{intent:'refund',target:'Lunch'},{...snapshot,transactions:[entry]}).actions).toMatchObject([{payload:{kind:'refund',refund_of:txid,category_id:food}}]));
 it('wallet creation, editing, archive, restore and deletion stay versioned and owned',()=>{
  expect(run('create wallet Travel',{intent:'create_wallet',amount:null,name:'Travel'}).actions).toMatchObject([{operation:'wallet.create',payload:{name:'Travel',opening_balance:'0'}}]);
  expect(run('rename wallet Cash to Pocket',{intent:'edit_wallet',amount:null,target:'Cash',name:'Pocket'}).actions).toMatchObject([{operation:'wallet.update',payload:{id:cash,version:1,name:'Pocket',opening_balance:'200000'}}]);
  for(const [intent,text,operation] of [['archive_wallet','archive wallet Cash','wallet.archive'],['restore_wallet','restore wallet Cash','wallet.archive'],['delete_wallet','delete wallet Cash','wallet.delete']] as const)expect(run(text,{intent,amount:null,target:'Cash'}).actions).toMatchObject([{operation,payload:{id:cash,version:1}}]);
 });
 const plan:Plan={id:saving,version:2,kind:'bill',name:'Rent',amount:'5000',wallet_id:cash,category_id:food,funding_id:null,due_on:'2026-11-29',next_on:'2026-11-29',frequency:'monthly',entry_kind:'expense',active:true};
 it('budget creation uses this month and never creates an expense',()=>expect(run('food budget 5000',{intent:'budget'}).actions).toMatchObject([{operation:'plan.save',payload:{kind:'budget',due_on:'2026-11-01',frequency:'monthly'}}]));
 it('goal creation explicitly states that a target is not yet funded',()=>expect(run('goal 5000',{intent:'goal'}).summaries[0]).toContain('no money is earmarked yet'));
 it('recurring rules require a schedule but bills and reservations can use today',()=>{
  expect(run('recurring food 5000',{intent:'recurring'}).actions).toEqual([]);
  expect(run('recurring food 5000 daily',{intent:'recurring',frequency:'daily'}).actions).toMatchObject([{payload:{kind:'rule',frequency:'daily'}}]);
  for(const intent of ['bill','reservation'] as const)expect(run(`${intent} food 5000`,{intent}).actions).toMatchObject([{payload:{kind:intent,due_on:'2026-11-29'}}]);
 });
 it('named plan cancellation, resume and edit preserve identity, funding and history',()=>{
  const s={...snapshot,plans:[plan]};
  expect(run('cancel Rent',{intent:'cancel_plan',target:'Rent',amount:null},s).actions).toMatchObject([{operation:'plan.save',payload:{id:saving,version:2,active:false}}]);
  expect(run('resume Rent',{intent:'resume_plan',target:'Rent',amount:null},s).actions).toMatchObject([{payload:{active:true}}]);
  expect(run('change Rent to 6000',{intent:'edit_plan',target:'Rent',amount:'6000'},s).actions).toMatchObject([{payload:{amount:'6000',wallet_id:cash,category_id:food}}]);
 });
 it('pay, fulfill and run use exact owned plan versions, not new duplicate entries',()=>{
  for(const [intent,kind,operation] of [['pay_bill','bill','bill.pay'],['fulfill_reservation','reservation','reservation.fulfill'],['run_rule','rule','rule.run']] as const)expect(run('record Rent',{intent,target:'Rent',amount:null},{...snapshot,plans:[{...plan,kind}]}).actions).toEqual([{operation,payload:{id:saving,version:2}}]);
 });
});
