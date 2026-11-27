import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

// Read the ignored local file directly. Never print configuration values.
const env = parseEnv(readFileSync(new URL("../.env.local", import.meta.url), "utf8"));
const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = (env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY)?.trim();
if (!url || !key) { console.error("Supabase local configuration is missing."); process.exit(1); }
const checks = [
  ["Auth settings", "/auth/v1/settings"],
  ["profiles", "/rest/v1/profiles?select=id&limit=1"],
  ["user_settings", "/rest/v1/user_settings?select=user_id&limit=1"],
  ["wallets", "/rest/v1/wallets?select=id&limit=1"],
  ["categories", "/rest/v1/categories?select=id&limit=1"],
];
if(process.argv.includes("--phase3")||process.argv.includes("--phase4")||process.argv.includes("--phase5")) checks.push(["transactions","/rest/v1/transactions?select=id&limit=1"],["transfers","/rest/v1/transfers?select=id&limit=1"]);
if(process.argv.includes("--phase4")||process.argv.includes("--phase5"))for(const table of ['planning_items','planning_funds','planning_occurrences','goal_contributions','notification_reads'])checks.push([table,`/rest/v1/${table}?select=*&limit=1`]);
if(process.argv.includes("--phase5"))for(const table of ['ai_preferences','ai_usage','ai_drafts','ai_conversations','ai_messages','ai_policy','ai_global_usage'])checks.push([table,`/rest/v1/${table}?select=*&limit=1`]);
let blocked = false;
for (const [name, path] of checks) {
  try {
    const response = await fetch(new URL(path, url), { headers: { apikey: key }, signal: AbortSignal.timeout(15000) });
    const body = await response.json();
    if (name === "Auth settings") {
      console.log(JSON.stringify({ check: name, status: response.status, emailEnabled: body.external?.email, googleEnabled: body.external?.google, emailAutoconfirm: body.mailer_autoconfirm }));
      blocked ||= !response.ok;
    } else {
      const state = body.code === "PGRST205" ? "migration_missing" : response.status === 401 || response.status === 403 ? "anonymous_access_denied" : response.ok && Array.isArray(body) && body.length === 0 ? "no_anonymous_rows_visible" : "review_required";
      console.log(JSON.stringify({ check: name, status: response.status, code: body.code ?? null, state }));
      blocked ||= state === "migration_missing" || state === "review_required";
    }
  } catch { console.log(JSON.stringify({ check: name, state: "connection_failed" })); blocked = true; }
}
console.log("These anonymous checks do not prove authenticated two-user RLS isolation.");
process.exitCode = blocked ? 1 : 0;
