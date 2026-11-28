import "server-only";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import {cache} from 'react';
// Request/render scoped only: layout and page share these small reads. No
// cross-request/user cache; each navigation still verifies Auth and fresh data.
export const getAccountBasics=cache(async function getAccountBasics(){
  const { user, supabase } = await requireUser();
  const [profile, settings] = await Promise.all([
    supabase.from("profiles").select("display_name,onboarding_completed_at").eq("id", user.id).single(),
    supabase.from("user_settings").select("language,currency,timezone,monthly_income_estimate,salary_day,budget_method").eq("user_id", user.id).single(),
  ]);
  if (profile.error || settings.error) throw new Error("Account data unavailable");
  if (!profile.data.onboarding_completed_at) redirect("/onboarding");
  return {profile:profile.data,settings:settings.data};
});
// Settings never uses wallet rows. Keep its public loader name while sharing
// exactly the same request-scoped cache key as layout/finance metadata.
export const getAccount=getAccountBasics;
