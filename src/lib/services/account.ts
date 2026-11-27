import "server-only";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
export async function getAccount() {
  const { user, supabase } = await requireUser();
  const [profile, settings, wallets] = await Promise.all([
    supabase.from("profiles").select("display_name,onboarding_completed_at").eq("id", user.id).single(),
    supabase.from("user_settings").select("language,currency,timezone,monthly_income_estimate,salary_day,budget_method").eq("user_id", user.id).single(),
    supabase.from("wallets").select("id,name,type,currency,opening_balance").eq("user_id", user.id).eq("archived", false).order("created_at"),
  ]);
  if (profile.error || settings.error || wallets.error) throw new Error("Account data unavailable");
  if (!profile.data.onboarding_completed_at) redirect("/onboarding");
  return { profile: profile.data, settings: settings.data, wallets: wallets.data };
}
