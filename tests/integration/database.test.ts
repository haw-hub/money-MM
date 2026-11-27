// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const A = "00000000-0000-4000-8000-000000000001";
const B = "00000000-0000-4000-8000-000000000002";
const db = new PGlite();
const payload = { display_name: "Min", language: "my", currency: "MMK", timezone: "Asia/Yangon", monthly_income_estimate: 1200000, salary_day: 25, budget_method: "custom", wallets: [{ name: "Cash", type: "cash", opening_balance: 50000 }] };
async function asUser(id: string | null, role = "authenticated") {
  await db.exec(`set local role ${role}`);
  await db.query("select set_config('request.jwt.claim.sub', $1, true)", [id ?? ""]);
}
async function onboard(data: unknown = payload) { return db.query("select public.complete_onboarding($1::jsonb)", [JSON.stringify(data)]); }

describe("real Phase 2 SQL migrations in embedded PostgreSQL (not live Supabase)", () => {
  beforeAll(async () => {
    // Only Supabase's platform-owned auth table/function/roles are emulated.
    // The application's migrations, triggers, constraints and RLS execute unchanged.
    await db.exec(`create schema auth; create role anon; create role authenticated;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema public,auth to anon,authenticated;
      grant execute on function auth.uid() to anon,authenticated;`);
    const root = path.resolve("supabase/migrations");
    for (const file of readdirSync(root).sort()) await db.exec(readFileSync(path.join(root,file), "utf8"));
    await db.query("insert into auth.users(id) values ($1),($2)", [A,B]);
  }, 30_000);
  beforeEach(async () => { await db.exec("begin"); });
  afterEach(async () => { await db.exec("rollback; reset role"); });
  afterAll(async () => { await db.close(); });

  it("creates isolated profiles, settings and all 21 categories on registration", async () => {
    await asUser(A);
    expect((await db.query("select * from public.profiles")).rows).toHaveLength(1);
    expect((await db.query("select * from public.user_settings")).rows).toHaveLength(1);
    expect((await db.query("select * from public.categories")).rows).toHaveLength(21);
  });
  it("cannot read B's profile, settings, categories or wallets", async () => {
    await asUser(B); await onboard(); await asUser(A);
    for (const table of ["profiles","user_settings","categories","wallets"]) {
      const key = table === "profiles" ? "id" : "user_id";
      expect((await db.query(`select * from public.${table} where ${key}=$1`, [B])).rows).toHaveLength(0);
    }
  });
  it("cannot modify another user's profile or settings", async () => {
    await asUser(A);
    expect((await db.query("update public.profiles set display_name='attack' where id=$1 returning id",[B])).rows).toHaveLength(0);
    expect((await db.query("update public.user_settings set language='en' where user_id=$1 returning user_id",[B])).rows).toHaveLength(0);
  });
  it("cannot delete another user's categories", async () => {
    await asUser(A);
    expect((await db.query("delete from public.categories where user_id=$1 returning id",[B])).rows).toHaveLength(0);
  });
  it("rejects forged owner IDs on insert", async () => {
    await asUser(A);
    await expect(db.query("insert into public.categories(user_id,name,type) values($1,'attack','expense')", [B])).rejects.toThrow(/row-level security/i);
  });
  it("anonymous users cannot read financial or profile data", async () => {
    await asUser(null,"anon");
    await expect(db.query("select * from public.profiles")).rejects.toThrow(/permission denied/i);
  });
  it("anonymous users cannot execute onboarding", async () => {
    await asUser(null,"anon");
    await expect(onboard()).rejects.toThrow(/permission denied/i);
  });
  it("authenticated role without a user cannot onboard", async () => {
    await asUser(null);
    await expect(onboard()).rejects.toThrow(/authentication required/i);
  });
  it("onboarding is retry-safe and stores estimates separately from opening funds", async () => {
    await asUser(A); await onboard(); await onboard();
    const wallets = await db.query<{ opening_balance: number }>("select opening_balance from public.wallets");
    expect(wallets.rows).toHaveLength(1);
    expect(Number(wallets.rows[0].opening_balance)).toBe(50000);
    const settings = await db.query<{monthly_income_estimate:number}>("select monthly_income_estimate from public.user_settings");
    expect(Number(settings.rows[0].monthly_income_estimate)).toBe(1200000);
  });
  it("rejects fractional opening balances at database level", async () => {
    await asUser(A);
    await expect(onboard({ ...payload, wallets: [{ name:"Cash",type:"cash",opening_balance:0.5 }] })).rejects.toThrow(/whole MMK/i);
  });
  it("invalid wallet rolls back all onboarding changes", async () => {
    await asUser(A); await db.exec("savepoint attempt");
    await expect(onboard({ ...payload, wallets: [...payload.wallets, {name:"Invalid",type:"cash",opening_balance:-1}] })).rejects.toThrow();
    await db.exec("rollback to savepoint attempt");
    expect((await db.query("select * from public.wallets")).rows).toHaveLength(0);
    expect((await db.query<{onboarding_completed_at: string|null}>("select onboarding_completed_at from public.profiles")).rows[0].onboarding_completed_at).toBeNull();
  });
  it("rejects timezone typos in the database", async () => {
    await asUser(A);
    await expect(onboard({ ...payload, timezone:"Asia/NotAPlace" })).rejects.toThrow(/invalid timezone/i);
  });
  it("profile update targets only the caller", async () => {
    await asUser(A);
    await db.query("select public.update_own_profile($1)",[JSON.stringify({...payload,display_name:"A updated"})]);
    await asUser(B);
    expect((await db.query<{display_name:string}>("select display_name from public.profiles")).rows[0].display_name).toBe("");
  });
  it("cannot forge onboarding completion directly", async () => {
    await asUser(A);
    await expect(db.query("update public.profiles set onboarding_completed_at=now() where id=$1",[A])).rejects.toThrow(/permission denied/i);
  });
  it("self deletion cascades owned records and leaves the other user intact", async () => {
    await asUser(A); await onboard(); await db.query("select public.delete_own_account()");
    expect((await db.query("select * from public.profiles")).rows).toHaveLength(0);
    expect((await db.query("select * from public.wallets")).rows).toHaveLength(0);
    await asUser(B);
    expect((await db.query("select * from public.profiles")).rows).toHaveLength(1);
    expect((await db.query("select * from public.categories")).rows).toHaveLength(21);
  });
});
