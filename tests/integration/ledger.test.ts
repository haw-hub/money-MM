// @vitest-environment node
import {PGlite} from "@electric-sql/pglite";
import {readFileSync,readdirSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {beforeAll,beforeEach,afterEach,afterAll,expect,it,describe} from "vitest";
import {summarize} from "@/lib/finance/engine";
import type {Snapshot} from "@/lib/finance/types";
const db=new PGlite();
const A="10000000-0000-4000-8000-000000000001",B="10000000-0000-4000-8000-000000000002";
let cash:string,bank:string,foreign:string,expenseCategory:string,incomeCategory:string;
async function user(id:string){await db.exec("set local role authenticated");await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);}
async function mutate(operation:string,payload:object,key=randomUUID()){const result=await db.query<{id:string}>("select public.finance_mutate($1,$2::jsonb,$3) as id",[operation,JSON.stringify(payload),key]);return result.rows[0].id;}
const newWallet=(name:string)=>({name,type:"cash",opening_balance:"100000",color:"#7567F8",include_in_total:true});
function entry(extra:object={}){return {kind:"expense",wallet_id:cash,destination_wallet_id:null,category_id:expenseCategory,refund_of:null,amount:"10000",description:"Test",notes:"",occurred_on:"2026-01-01",...extra};}
async function snapshot(){return (await db.query<{data:{transactions:{id:string;amount:string}[];wallets:{id:string}[]}}>("select public.finance_snapshot() as data")).rows[0].data;}
describe("PostgreSQL financial atomicity, ownership and idempotency",()=>{
  beforeAll(async()=>{
    await db.exec(`create schema auth;create role anon;create role authenticated;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema public,auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`);
    for(const file of readdirSync("supabase/migrations").sort())await db.exec(readFileSync(`supabase/migrations/${file}`,"utf8"));
    await db.query("insert into auth.users values($1),($2)",[A,B]);
    await db.exec("begin");await user(A);cash=await mutate("wallet.create",newWallet("Cash"));bank=await mutate("wallet.create",newWallet("Bank"));
    expenseCategory=(await db.query<{id:string}>("select id from public.categories where type='expense' limit 1")).rows[0].id;
    incomeCategory=(await db.query<{id:string}>("select id from public.categories where type='income' limit 1")).rows[0].id;
    await user(B);foreign=await mutate("wallet.create",newWallet("Foreign"));await db.exec("commit;reset role");
  },30000);
  beforeEach(async()=>{await db.exec("begin");await user(A);});
  afterEach(async()=>{await db.exec("rollback;reset role");});afterAll(async()=>db.close());
  it("creates one transfer row containing both wallet effects",async()=>{await mutate("entry.save",entry({kind:"transfer",category_id:null,destination_wallet_id:bank}));expect((await snapshot()).transactions).toHaveLength(1);expect((await db.query("select * from public.transfers")).rows).toHaveLength(1);});
  it("failed transfer cannot leave a debit or credit behind",async()=>{await db.exec("savepoint attempt");await expect(mutate("entry.save",entry({kind:"transfer",category_id:null,destination_wallet_id:foreign}))).rejects.toThrow(/INVALID_WALLET/);await db.exec("rollback to savepoint attempt");expect((await snapshot()).transactions).toHaveLength(0);});
  it("repeated create requests do not duplicate transactions",async()=>{const key=randomUUID(),payload=entry();expect(await mutate("entry.save",payload,key)).toBe(await mutate("entry.save",payload,key));expect((await snapshot()).transactions).toHaveLength(1);});
  it("same idempotency key with changed data is rejected",async()=>{const key=randomUUID();await mutate("entry.save",entry(),key);await expect(mutate("entry.save",entry({amount:"1"}),key)).rejects.toThrow(/IDEMPOTENCY_CONFLICT/);});
  it("deleting then retrying a create cannot resurrect a transaction",async()=>{const key=randomUUID(),payload=entry(),id=await mutate("entry.save",payload,key);await mutate("entry.delete",{id,version:1});await mutate("entry.save",payload,key);expect((await snapshot()).transactions).toHaveLength(0);});
  it("edit replaces the original amount and uses a version check",async()=>{const id=await mutate("entry.save",entry());await mutate("entry.save",entry({id,version:1,amount:"5000"}));expect((await snapshot()).transactions[0].amount).toBe("5000");await expect(mutate("entry.save",entry({id,version:1,amount:"1"}))).rejects.toThrow(/STALE_VERSION/);});
  it("rejects forged owner IDs",async()=>await expect(mutate("entry.save",entry({user_id:B}))).rejects.toThrow(/INVALID_INPUT/));
  it("rejects another user's wallet",async()=>await expect(mutate("entry.save",entry({wallet_id:foreign}))).rejects.toThrow(/INVALID_WALLET/));
  it("B cannot read A's ledger or mutate A's entries",async()=>{const id=await mutate("entry.save",entry());await user(B);expect((await snapshot()).transactions).toHaveLength(0);await expect(mutate("entry.delete",{id,version:1})).rejects.toThrow(/NOT_FOUND/);});
  it("cannot directly insert a transfer outside the financial service",async()=>await expect(db.query("insert into public.transactions(user_id) values($1)",[A])).rejects.toThrow(/permission denied/));
  it("rejects refunds that exceed original expense",async()=>{const id=await mutate("entry.save",entry());await mutate("entry.save",entry({kind:"refund",refund_of:id,amount:"6000"}));await expect(mutate("entry.save",entry({kind:"refund",refund_of:id,amount:"5000"}))).rejects.toThrow(/REFUND_EXCEEDS_EXPENSE/);});
  it("protects original expenses with linked refunds",async()=>{const id=await mutate("entry.save",entry());await mutate("entry.save",entry({kind:"refund",refund_of:id,amount:"1"}));await expect(mutate("entry.delete",{id,version:1})).rejects.toThrow(/EXPENSE_HAS_REFUNDS/);});
  it("rejects refund linked to a deleted expense",async()=>{const id=await mutate("entry.save",entry());await mutate("entry.delete",{id,version:1});await expect(mutate("entry.save",entry({kind:"refund",refund_of:id,amount:"1"}))).rejects.toThrow(/INVALID_REFUND/);});
  it("rejects fractional MMK",async()=>await expect(mutate("entry.save",entry({amount:"1.5"}))).rejects.toThrow(/INVALID_AMOUNT/));
  it("rejects future received-income entries",async()=>await expect(mutate("entry.save",entry({kind:"income",category_id:incomeCategory,occurred_on:"2099-01-01"}))).rejects.toThrow(/INVALID_DATE/));
  it("permits negative adjustments without treating them as expenses",async()=>{await mutate("entry.save",entry({kind:"adjustment",category_id:null,amount:"-5000"}));expect((await snapshot()).transactions[0].amount).toBe("-5000");});
  it("archived wallets retain history but reject new entries",async()=>{await mutate("wallet.archive",{id:cash,version:1,archived:true});expect((await snapshot()).wallets).toHaveLength(2);await expect(mutate("entry.save",entry())).rejects.toThrow(/INVALID_WALLET/);});
  it("wallets with even deleted history cannot be deleted",async()=>{const id=await mutate("entry.save",entry());await mutate("entry.delete",{id,version:1});await expect(mutate("wallet.delete",{id:cash,version:1})).rejects.toThrow(/WALLET_HAS_HISTORY/);});
  it("opening balances are immutable",async()=>await expect(mutate("wallet.update",{...newWallet("Cash"),id:cash,version:1,opening_balance:"1"})).rejects.toThrow(/OPENING_BALANCE_IMMUTABLE/));
  it("anonymous users cannot read ledger",async()=>{await db.exec("set local role anon");await expect(db.query("select * from public.transactions")).rejects.toThrow(/permission denied/);});
  it("transfer view enforces caller RLS",async()=>{await mutate("entry.save",entry({kind:"transfer",category_id:null,destination_wallet_id:bank}));await user(B);expect((await db.query("select * from public.transfers")).rows).toHaveLength(0);});
  it("account deletion cascades ledger and idempotency receipts",async()=>{const expense=await mutate("entry.save",entry());await mutate("entry.save",entry({kind:"refund",refund_of:expense,amount:"100"}));await db.query("select public.delete_own_account()");expect((await snapshot()).transactions).toHaveLength(0);await db.exec("reset role");expect((await db.query("select * from public.finance_requests where user_id=$1",[A])).rows).toHaveLength(0);});
  it("failed onboarding retry cannot create a second opening wallet",async()=>{const key=randomUUID();await mutate("wallet.create",newWallet("Once"),key);await mutate("wallet.create",newWallet("Once"),key);expect((await snapshot()).wallets).toHaveLength(3);});
  it("SQL snapshots and finance engine reconcile every transaction kind",async()=>{
    await mutate("entry.save",entry({kind:"income",category_id:incomeCategory,amount:"50000"}));
    const expense=await mutate("entry.save",entry());
    await mutate("entry.save",entry({kind:"transfer",category_id:null,destination_wallet_id:bank,amount:"20000"}));
    await mutate("entry.save",entry({kind:"refund",refund_of:expense,amount:"4000"}));
    await mutate("entry.save",entry({kind:"adjustment",category_id:null,amount:"-3000"}));
    const data=await snapshot() as unknown as Snapshot;
    expect(summarize(data,"2026-01-01")).toMatchObject({total:"241000",income:"50000",expense:"6000",balances:{[cash]:"121000",[bank]:"120000"}});
  });
  it("editing and deletion change authoritative snapshot-derived totals",async()=>{
    const id=await mutate("entry.save",entry());await mutate("entry.save",entry({id,version:1,amount:"20000"}));
    expect(summarize(await snapshot() as unknown as Snapshot,"2026-01-01").total).toBe("180000");
    await mutate("entry.delete",{id,version:2});expect(summarize(await snapshot() as unknown as Snapshot,"2026-01-01").total).toBe("200000");
  });
});
