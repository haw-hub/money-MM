import { createClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { json, readBody, sameOrigin } from "@/lib/security/http";
import { profileSchema } from "@/lib/validation/account";

export async function GET() {
  if (!supabaseConfig()) return json({ error: "NOT_CONFIGURED" }, 503);
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return json({ error: "UNAUTHORIZED" }, 401);
  const [profile, settings] = await Promise.all([
    supabase.from("profiles").select("display_name,onboarding_completed_at").eq("id", user.id).single(),
    supabase.from("user_settings").select("language,currency,timezone,monthly_income_estimate,salary_day,budget_method").eq("user_id", user.id).single(),
  ]);
  if (profile.error || settings.error) return json({ error: "LOAD_FAILED" }, 500);
  return json({ data: { profile: profile.data, settings: settings.data } });
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return json({ error: "FORBIDDEN" }, 403);
  if (!supabaseConfig()) return json({ error: "NOT_CONFIGURED" }, 503);
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return json({ error: "UNAUTHORIZED" }, 401);
  try {
    const parsed = profileSchema.safeParse(await readBody(request));
    if (!parsed.success) return json({ error: "INVALID_INPUT" }, 400);
    const { error: saveError } = await supabase.rpc("update_own_profile", { payload: parsed.data });
    return saveError ? json({ error: "SAVE_FAILED" }, 400) : json({ ok: true });
  } catch { return json({ error: "INVALID_REQUEST" }, 400); }
}
