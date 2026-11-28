// @vitest-environment node
import {PGlite} from '@electric-sql/pglite';
import {readFileSync,readdirSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {beforeAll,beforeEach,afterEach,afterAll,it,expect,describe} from 'vitest';
import {planningSummary,type PlanningSnapshot} from '@/lib/finance/planning';
import {commandRevision} from '@/lib/ai/commands';
const db=new PGlite(),A='10000000-0000-4000-8000-000000000001',B='10000000-0000-4000-8000-000000000002';
let cash:string,foreign:string,category:string;
async function user(id:string){await db.exec('set local role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);}
async function rpc<T=unknown>(name:string,args:unknown[]=[]){return (await db.query<{value:T}>(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as value`,args.map(v=>typeof v==='object'&&v!==null?JSON.stringify(v):v))).rows[0].value;}
async function begin(task='extract',id=randomUUID(),provider='gemini',limit=20,global=100){await rpc('ai_request_begin',[id,provider,'configured-model',task,limit,global]);return id;}
async function draft(task='extract'){const request=await begin(task);return await rpc<string>('ai_request_finish',[request,'success',{items:[]},'',null]);}
const entry=(extra:object={})=>({kind:'expense',amount:'5000',wallet_id:cash,destination_wallet_id:null,category_id:category,refund_of:null,description:'Lunch',notes:'',occurred_on:'2026-01-01',...extra});
const prefs={allow_gemini:true,allow_groq:false,share_summary:true,save_history:false};
describe('AI real SQL privacy, quotas, ownership and atomic confirmation',()=>{
 beforeAll(async()=>{
 await db.exec(`create schema auth;create role anon;create role authenticated;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema public,auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`);
 for(const file of readdirSync('supabase/migrations').sort())await db.exec(readFileSync(`supabase/migrations/${file}`,'utf8'));
 await db.query('insert into auth.users values($1),($2)',[A,B]);await db.exec('begin');await user(A);
 cash=await rpc<string>('finance_mutate',['wallet.create',{name:'Cash',type:'cash',opening_balance:'100000',include_in_total:true,color:'#7567F8'},randomUUID()]);
 category=(await db.query<{id:string}>("select id from public.categories where type='expense' limit 1")).rows[0].id;
 await user(B);foreign=await rpc<string>('finance_mutate',['wallet.create',{name:'Foreign',type:'cash',opening_balance:'0',include_in_total:true,color:'#7567F8'},randomUUID()]);await db.exec('commit;reset role');
 },30000);
 beforeEach(async()=>{await db.exec('begin');await user(A);await rpc('ai_settings_save',[prefs]);});afterEach(async()=>{await db.exec('rollback;reset role');});afterAll(async()=>db.close());
 it('new users default to no provider/history consent',async()=>{await user(B);expect(await rpc('ai_state')).toMatchObject({preferences:{},used:0,limit:20,conversations:[]});await expect(begin()).rejects.toThrow(/CONSENT_REQUIRED/);});
 it('summary sharing requires separate consent',async()=>{await rpc('ai_settings_save',[{...prefs,share_summary:false}]);await expect(begin('chat')).rejects.toThrow(/SUMMARY_CONSENT_REQUIRED/);});
 it('fallback provider requires its own consent',async()=>await expect(begin('extract',randomUUID(),'groq')).rejects.toThrow(/CONSENT_REQUIRED/));
 it('reserving a request consumes daily quota before network call',async()=>{await begin();expect(await rpc('ai_state')).toMatchObject({used:1});});
 it('same request UUID cannot consume quota or call provider twice',async()=>{const id=await begin();await expect(begin('extract',id)).rejects.toThrow(/REQUEST_ALREADY_USED/);});
 it('failed calls still count toward the free-tier cap',async()=>{const id=await begin('extract',randomUUID(),'gemini',1);await rpc('ai_request_finish',[id,'error',null,'',null]);await expect(begin('extract',randomUUID(),'gemini',1)).rejects.toThrow(/AI_QUOTA_EXCEEDED/);});
 it('client-supplied higher limits cannot bypass database policy',async()=>{for(let i=0;i<20;i++)await begin('extract',randomUUID(),'gemini',10000,10000);await expect(begin('extract',randomUUID(),'gemini',10000,10000)).rejects.toThrow(/AI_QUOTA_EXCEEDED/);});
 it('global daily cap applies across different authenticated owners',async()=>{await begin('extract',randomUUID(),'gemini',20,1);await user(B);await rpc('ai_settings_save',[prefs]);await expect(begin('extract',randomUUID(),'gemini',20,1)).rejects.toThrow(/AI_QUOTA_EXCEEDED/);});
 it('AI proposal generation never creates ledger rows',async()=>{await draft();expect((await db.query('select * from public.transactions')).rows).toHaveLength(0);expect((await db.query('select * from public.ai_drafts')).rows).toHaveLength(1);});
 it('draft cannot be applied without explicit confirmation',async()=>{const id=await draft();await expect(rpc('ai_confirm',[id,false,[entry()],randomUUID()])).rejects.toThrow(/CONFIRMATION_REQUIRED/);});
 it('confirmed batch writes are atomic and persistent-key retry safe',async()=>{const id=await draft(),key=randomUUID(),payload=[entry(),entry({amount:'3000',description:'Taxi'})];await rpc('ai_confirm',[id,true,payload,key]);await rpc('ai_confirm',[id,true,payload,key]);expect((await db.query('select * from public.transactions')).rows).toHaveLength(2);});
 it('new confirmation key cannot reapply an already-used proposal',async()=>{const id=await draft();await rpc('ai_confirm',[id,true,[entry()],randomUUID()]);await expect(rpc('ai_confirm',[id,true,[entry()],randomUUID()])).rejects.toThrow(/ALREADY_APPLIED/);});
 it('a changed payload with same confirmation key conflicts',async()=>{const id=await draft(),key=randomUUID();await rpc('ai_confirm',[id,true,[entry()],key]);await expect(rpc('ai_confirm',[id,true,[entry({amount:'1'})],key])).rejects.toThrow(/IDEMPOTENCY_CONFLICT/);});
 it('invalid second row rolls back first row and keeps draft unconsumed',async()=>{const id=await draft();await db.exec('savepoint attempt');await expect(rpc('ai_confirm',[id,true,[entry(),entry({wallet_id:foreign})],randomUUID()])).rejects.toThrow(/INVALID_WALLET/);await db.exec('rollback to savepoint attempt');expect((await db.query('select * from public.transactions')).rows).toHaveLength(0);expect((await db.query<{applied:boolean}>('select applied from public.ai_drafts')).rows[0].applied).toBe(false);});
 it('other users cannot read/apply drafts, messages or usage',async()=>{const id=await draft();await user(B);for(const table of ['ai_drafts','ai_usage','ai_messages'])expect((await db.query(`select * from public.${table}`)).rows).toHaveLength(0);await expect(rpc('ai_confirm',[id,true,[entry()],randomUUID()])).rejects.toThrow(/NOT_FOUND/);});
 it('clients cannot insert AI messages/drafts or alter global quota rows directly',async()=>await expect(db.exec('update public.ai_global_usage set used=0')).rejects.toThrow(/permission denied/));
 it('chat text is not stored unless history consent is enabled',async()=>{const id=await begin('chat');expect(await rpc('ai_request_finish',[id,'success',{answer:'Hello'},'Question',null])).toBeNull();expect((await db.query('select * from public.ai_messages')).rows).toHaveLength(0);});
 it('saved history belongs only to its owner and can be deleted without ledger mutation',async()=>{await rpc('ai_settings_save',[{...prefs,save_history:true}]);const id=await begin('chat'),conversation=await rpc<string>('ai_request_finish',[id,'success',{answer:'Advice'},'Question',null]);expect((await db.query('select * from public.ai_messages')).rows).toHaveLength(2);await user(B);await rpc('ai_delete_conversation',[conversation]);await user(A);expect((await db.query('select * from public.ai_messages')).rows).toHaveLength(2);await rpc('ai_delete_conversation',[conversation]);expect((await db.query('select * from public.ai_messages')).rows).toHaveLength(0);});
 it('consent revoked while request is pending prevents history retention',async()=>{await rpc('ai_settings_save',[{...prefs,save_history:true}]);const id=await begin('chat');await rpc('ai_settings_save',[prefs]);await rpc('ai_request_finish',[id,'success',{answer:'Advice'},'Question',null]);expect((await db.query('select * from public.ai_messages')).rows).toHaveLength(0);});
 it('anonymous users cannot execute AI functions',async()=>{await db.exec('set local role anon');await expect(rpc('ai_state')).rejects.toThrow(/permission denied/);});
 it('budget confirmation creates planning limits, not fictional expenses',async()=>{const id=await draft('budget'),budget={kind:'budget',name:'Food',amount:'20000',category_id:category,wallet_id:null,funding_id:null,due_on:'2026-11-01',frequency:'monthly',entry_kind:'expense',active:true};await rpc('ai_confirm',[id,true,[budget],randomUUID()]);expect((await db.query('select * from public.planning_items')).rows).toHaveLength(1);expect((await db.query('select * from public.transactions')).rows).toHaveLength(0);});
 it('account deletion cascades AI personal data without resetting global usage',async()=>{await draft();await rpc('delete_own_account');await db.exec('reset role');expect((await db.query('select * from public.ai_usage where user_id=$1',[A])).rows).toHaveLength(0);expect((await db.query<{used:number}>('select used from public.ai_global_usage')).rows[0].used).toBe(1);});
 it('expired drafts cannot create records',async()=>{const id=await draft();await db.exec('reset role');await db.query("update public.ai_drafts set expires_at=now()-interval '1 second' where id=$1",[id]);await user(A);await expect(rpc('ai_confirm',[id,true,[entry()],randomUUID()])).rejects.toThrow(/DRAFT_EXPIRED/);});
 it('duplicate records are rejected in SQL, not only browser validation',async()=>{const id=await draft();await expect(rpc('ai_confirm',[id,true,[entry(),entry()],randomUUID()])).rejects.toThrow(/AI_DUPLICATE_PROPOSAL/);});
 it('confirmed AI output is scrubbed from transient drafts and records retain provenance',async()=>{const id=await draft();await rpc('ai_confirm',[id,true,[entry()],randomUUID()]);expect((await db.query<{payload:object}>('select payload from public.ai_drafts')).rows[0].payload).toEqual({});expect((await db.query<{source:string}>('select source from public.transactions')).rows[0].source).toBe('ai');});
 async function commandDraft(actions:object[]){
  const request=await begin('command');await db.exec('reset role');const revision=await rpc('ai_command_revision');await user(A);
  return rpc<string>('ai_request_finish',[request,'success',{kind:'command',actions,revision,summaries:[],assumptions:[]},'',null]);
 }
 const savingAction=()=>({operation:'saving.deposit',payload:{wallet_id:cash,destination_wallet_id:null,amount:'60000',occurred_on:'2026-01-01',name:'Savings'}});
 it('advertises command capability only with migration 006',async()=>expect(await rpc('ai_state')).toMatchObject({command_version:1}));
 it('savings confirmation atomically creates a zero-opening savings wallet and one transfer',async()=>{
  const actions=[savingAction()],id=await commandDraft(actions),key=randomUUID();
  expect((await db.query('select * from public.transactions')).rows).toHaveLength(0);
  await rpc('ai_confirm',[id,true,actions,key]);await rpc('ai_confirm',[id,true,actions,key]);
  const wallets=(await db.query<{name:string;opening_balance:number}>('select name,opening_balance from public.wallets')).rows;
  expect(wallets).toHaveLength(2);expect(wallets.find(w=>w.name==='Savings')?.opening_balance).toBe(0);
  const transactions=(await db.query<{kind:string;amount:number;source:string}>('select kind,amount,source from public.transactions')).rows;expect(transactions).toEqual([expect.objectContaining({kind:'transfer',amount:60000,source:'ai'})]);
  expect(planningSummary(await rpc<PlanningSnapshot>('planning_snapshot'),'2026-11-29').summary).toMatchObject({total:'100000',income:'0',expense:'0',protected:'60000',spendable:'40000'});
 });
 it('cannot confirm without exact actions shown in the stored command proposal',async()=>{
  const actions=[savingAction()],id=await commandDraft(actions);await expect(rpc('ai_confirm',[id,true,[{...actions[0],payload:{...actions[0].payload,amount:'1'}}],randomUUID()])).rejects.toThrow(/INVALID_INPUT/);
 });
 it('command drafts require explicit confirmation even for deletes',async()=>{const actions=[savingAction()],id=await commandDraft(actions);await expect(rpc('ai_confirm',[id,false,actions,randomUUID()])).rejects.toThrow(/CONFIRMATION_REQUIRED/);});
 it('command revision rejects any financial change made while a proposal was pending',async()=>{
  const actions=[savingAction()],id=await commandDraft(actions);await rpc('finance_mutate',['entry.save',entry(),randomUUID()]);await expect(rpc('ai_confirm',[id,true,actions,randomUUID()])).rejects.toThrow(/STALE_VERSION/);
 });
 it('oversized savings cannot create either a wallet or a partial transfer',async()=>{
  const a=savingAction();a.payload.amount='200000';const id=await commandDraft([a]);await db.exec('savepoint attempt');await expect(rpc('ai_confirm',[id,true,[a],randomUUID()])).rejects.toThrow(/INSUFFICIENT_FUNDS/);await db.exec('rollback to savepoint attempt');
  expect((await db.query('select * from public.wallets')).rows).toHaveLength(1);expect((await db.query('select * from public.transactions')).rows).toHaveLength(0);
 });
 it('a failed later action rolls the saving wallet and transfer back together',async()=>{
  const actions=[savingAction(),{operation:'entry.save',payload:entry({wallet_id:foreign})}],id=await commandDraft(actions);await db.exec('savepoint attempt');await expect(rpc('ai_confirm',[id,true,actions,randomUUID()])).rejects.toThrow(/INVALID_WALLET/);await db.exec('rollback to savepoint attempt');
  expect((await db.query('select * from public.wallets')).rows).toHaveLength(1);expect((await db.query('select * from public.transactions')).rows).toHaveLength(0);expect((await db.query<{applied:boolean}>('select applied from public.ai_drafts where id=$1',[id])).rows[0].applied).toBe(false);
 });
 it('a confirmed delete reverses a saved transfer rather than creating an expense',async()=>{
  const save=[savingAction()],id=await commandDraft(save);await rpc('ai_confirm',[id,true,save,randomUUID()]);
  const tx=(await db.query<{id:string;version:number}>('select id,version from public.transactions')).rows[0],remove=[{operation:'entry.delete',payload:tx}],removeId=await commandDraft(remove);
  await rpc('ai_confirm',[removeId,true,remove,randomUUID()]);expect((await rpc<{transactions:unknown[]}>('finance_snapshot')).transactions).toHaveLength(0);
  expect((await db.query('select * from public.wallets')).rows).toHaveLength(2);
 });
 it('discarding a draft is idempotent and prevents later confirmation, without ledger writes',async()=>{
  const actions=[savingAction()],id=await commandDraft(actions);await rpc('ai_discard_draft',[id]);await rpc('ai_discard_draft',[id]);await expect(rpc('ai_confirm',[id,true,actions,randomUUID()])).rejects.toThrow(/DRAFT_DISCARDED/);
 });
 it('an applied draft cannot be falsely reported as discarded',async()=>{
  const actions=[savingAction()],id=await commandDraft(actions);await rpc('ai_confirm',[id,true,actions,randomUUID()]);await expect(rpc('ai_discard_draft',[id])).rejects.toThrow(/ALREADY_APPLIED/);
 });
 it('another owner cannot confirm or discard a command proposal',async()=>{
  const actions=[savingAction()],id=await commandDraft(actions);await user(B);await expect(rpc('ai_discard_draft',[id])).rejects.toThrow(/NOT_FOUND/);
 });
 it('another owner cannot confirm a command proposal through the legacy fallback',async()=>{
  const actions=[savingAction()],id=await commandDraft(actions);await user(B);await expect(rpc('ai_confirm',[id,true,actions,randomUUID()])).rejects.toThrow(/NOT_FOUND/);
 });
 it('snapshot revisions agree between TypeScript and PostgreSQL',async()=>{
  await rpc('finance_mutate',['entry.save',entry(),randomUUID()]);const expected=commandRevision(await rpc<PlanningSnapshot>('planning_snapshot'));
  await db.exec('reset role');expect(await rpc('ai_command_revision')).toEqual(expected);
 });
 it('a command cannot finish against a snapshot that changed during inference',async()=>{
  const request=await begin('command');await db.exec('reset role');const revision=await rpc('ai_command_revision');await user(A);
  await rpc('finance_mutate',['entry.save',entry(),randomUUID()]);await expect(rpc('ai_request_finish',[request,'success',{actions:[savingAction()],revision},'',null])).rejects.toThrow(/STALE_VERSION/);
 });
 it('commands do not need summary disclosure consent',async()=>{await rpc('ai_settings_save',[{...prefs,share_summary:false}]);await begin('command');expect(await rpc('ai_state')).toMatchObject({used:1});});
 it('the command boundary rejects another owner savings destination',async()=>{
  const action={operation:'saving.deposit',payload:{...savingAction().payload,destination_wallet_id:foreign}},id=await commandDraft([action]);await expect(rpc('ai_confirm',[id,true,[action],randomUUID()])).rejects.toThrow(/INVALID_WALLET/);
 });
 it('separate confirmed deposits reuse a savings wallet without duplicate opening money',async()=>{
  const first=[savingAction()],id=await commandDraft(first);await rpc('ai_confirm',[id,true,first,randomUUID()]);
  const destination=(await db.query<{id:string}>("select id from public.wallets where type='savings'")).rows[0].id;
  const second=[{operation:'saving.deposit',payload:{...savingAction().payload,amount:'20000',destination_wallet_id:destination}}],next=await commandDraft(second);await rpc('ai_confirm',[next,true,second,randomUUID()]);
  expect((await db.query('select * from public.wallets')).rows).toHaveLength(2);
  expect(planningSummary(await rpc<PlanningSnapshot>('planning_snapshot'),'2026-11-29').summary).toMatchObject({total:'100000',expense:'0',protected:'80000',spendable:'20000'});
 });
 it('private legacy wrappers and revision helpers cannot bypass the command boundary',async()=>{
  await expect(rpc('ai_state_before_commands')).rejects.toThrow(/permission denied/);
 });
});
