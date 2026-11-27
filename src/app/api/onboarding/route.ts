import { createClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { json, readBody, sameOrigin } from "@/lib/security/http";
import { onboardingSchema } from "@/lib/validation/account";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "FORBIDDEN" }, 403);
  if (!supabaseConfig()) return json({ error: "NOT_CONFIGURED" }, 503);
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return json({ error: "UNAUTHORIZED" }, 401);
  try {
    const parsed = onboardingSchema.safeParse(await readBody(request));
    if (!parsed.success) return json({ error: "INVALID_INPUT" }, 400);
    const { error: saveError } = await supabase.rpc("complete_onboarding", { payload: parsed.data });
    return saveError ? json({ error: "SAVE_FAILED" }, 400) : json({ ok: true, redirect: "/app" });
  } catch { return json({ error: "INVALID_REQUEST" }, 400); }
}
