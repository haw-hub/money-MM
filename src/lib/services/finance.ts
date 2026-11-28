import "server-only";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import {getAccountBasics} from './account';
import {cache} from 'react';
import { localDate } from "@/lib/finance/engine";
import {planningSummary} from "@/lib/finance/planning";
import type {PlanningSnapshot} from "@/lib/finance/planning";
const money=z.string().regex(/^-?\d+$/);
export const snapshotSchema=z.object({
  wallets:z.array(z.object({id:z.uuid(),name:z.string(),type:z.string(),currency:z.literal("MMK"),opening_balance:money,include_in_total:z.boolean(),archived:z.boolean(),color:z.string(),version:z.number().int()})),
  transactions:z.array(z.object({id:z.uuid(),wallet_id:z.uuid(),destination_wallet_id:z.uuid().nullable(),category_id:z.uuid().nullable(),refund_of:z.uuid().nullable(),kind:z.enum(["income","expense","transfer","refund","adjustment"]),amount:money,description:z.string(),notes:z.string(),occurred_on:z.string(),version:z.number().int()})),
  categories:z.array(z.object({id:z.uuid(),name:z.string(),type:z.enum(["income","expense"]),is_default:z.boolean().optional()})),
});
const planningSchema=snapshotSchema.extend({
  plans:z.array(z.object({id:z.uuid(),kind:z.enum(['budget','reservation','goal','bill','rule']),name:z.string(),amount:money,wallet_id:z.uuid().nullable(),category_id:z.uuid().nullable(),funding_id:z.uuid().nullable(),due_on:z.string(),next_on:z.string(),frequency:z.enum(['daily','weekly','monthly','yearly','custom']),interval_days:z.number().int(),notes:z.string(),priority:z.enum(['low','normal','high']),entry_kind:z.enum(['income','expense']),active:z.boolean(),version:z.number().int()})),
  funds:z.array(z.object({id:z.uuid(),wallet_id:z.uuid(),amount:money,version:z.number().int()})),
  occurrences:z.array(z.object({item_id:z.uuid(),transaction_id:z.uuid(),occurred_on:z.string()})),reads:z.array(z.string()),
  spending_until:z.string().nullable(),timezone:z.string(),expected_income:money,contributions:z.array(z.object({funding_id:z.uuid(),amount:money,created_at:z.string()})),
});
export const loadFinance=cache(async function loadFinance() {
  const {supabase}=await requireUser();
  const [{profile,settings},result]=await Promise.all([
    getAccountBasics(),
    supabase.rpc("planning_snapshot"),
  ]);
  let snapshot:PlanningSnapshot,planningRequired=false;
  if(result.error){
    if(result.error.code!=="PGRST202")throw new Error("Financial data unavailable");
    const legacy=await supabase.rpc('finance_snapshot');
    if(legacy.error){if(legacy.error.code==='PGRST202')return {migrationRequired:true as const};throw new Error('Financial data unavailable');}
    snapshot={...snapshotSchema.parse(legacy.data),plans:[],funds:[],occurrences:[],reads:[]};planningRequired=true;
  }else snapshot=planningSchema.parse(result.data);
  const today=localDate(new Date(),settings.timezone);
  const planning=planningSummary(snapshot,today,settings.salary_day);
  return {migrationRequired:false as const,planningRequired,snapshot,planning,summary:planning.summary,today,language:settings.language as "en"|"my",name:profile.display_name};
});
