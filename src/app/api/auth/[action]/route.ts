import { createClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { allowRequest, json, readBody, sameOrigin, requestOrigin } from "@/lib/security/http";
import { credentialsSchema, deleteSchema, loginSchema, passwordSchema } from "@/lib/validation/account";
import { z } from "zod";

export async function POST(request: Request, context: { params: Promise<{ action: string }> }) {
  if (!sameOrigin(request)) return json({ error: "FORBIDDEN" }, 403);
  if (!allowRequest("auth:global", 120)) return json({ error: "RATE_LIMITED" }, 429);
  if (!supabaseConfig()) return json({ error: "NOT_CONFIGURED" }, 503);
  const { action } = await context.params;
  try {
    const body = await readBody(request);
    const supabase = await createClient();
    const origin = requestOrigin(request);
    if (action === "login" || action === "register") {
      const parsed = (action === "register" ? credentialsSchema : loginSchema).safeParse(body);
      if (!parsed.success) return json({ error: "INVALID_INPUT" }, 400);
      if (!allowRequest(`auth:${parsed.data.email.toLowerCase()}`, 8)) return json({ error: "RATE_LIMITED" }, 429);
      const result = action === "login"
        ? await supabase.auth.signInWithPassword(parsed.data)
        : await supabase.auth.signUp({ ...parsed.data, options: { emailRedirectTo: `${origin}/auth/callback` } });
      if (result.error) return json({ error: action === "login" ? "INVALID_CREDENTIALS" : "AUTH_FAILED" }, 400);
      return json({ ok: true, redirect: result.data.session ? "/app" : null, message: "CHECK_EMAIL" });
    }
    if (action === "forgot-password") {
      const parsed = z.object({ email: z.email().max(254) }).strict().safeParse(body);
      if (!parsed.success) return json({ error: "INVALID_INPUT" }, 400);
      if (!allowRequest(`reset:${parsed.data.email.toLowerCase()}`, 3)) return json({ error: "RATE_LIMITED" }, 429);
      await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo: `${origin}/auth/callback?next=/reset-password` });
      return json({ ok: true, message: "CHECK_EMAIL" });
    }
    if (action === "google") {
      if (process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED !== "true") return json({ error: "NOT_CONFIGURED" }, 503);
      const { data, error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${origin}/auth/callback`, skipBrowserRedirect: true } });
      return error || !data.url ? json({ error: "AUTH_FAILED" }, 400) : json({ ok: true, redirect: data.url });
    }
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return json({ error: "UNAUTHORIZED" }, 401);
    if (action === "logout") {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      return error ? json({ error: "AUTH_FAILED" }, 400) : json({ ok: true, redirect: "/login" });
    }
    if (action === "update-password") {
      const parsed = z.object({ password: passwordSchema }).strict().safeParse(body);
      if (!parsed.success) return json({ error: "INVALID_INPUT" }, 400);
      const { error } = await supabase.auth.updateUser(parsed.data);
      if (error) return json({ error: "AUTH_FAILED" }, 400);
      await supabase.auth.signOut({ scope: "global" });
      return json({ ok: true, redirect: "/login" });
    }
    if (action === "delete-account") {
      const parsed = deleteSchema.safeParse(body);
      if (!parsed.success || !user.email) return json({ error: "INVALID_INPUT" }, 400);
      const reauth = await supabase.auth.signInWithPassword({ email: user.email, password: parsed.data.password });
      if (reauth.error || reauth.data.user?.id !== user.id) return json({ error: "INVALID_CREDENTIALS" }, 403);
      const { error } = await supabase.rpc("delete_own_account");
      if (error) return json({ error: "SAVE_FAILED" }, 400);
      await supabase.auth.signOut({ scope: "local" });
      return json({ ok: true, redirect: "/login" });
    }
    return json({ error: "NOT_FOUND" }, 404);
  } catch { return json({ error: "INVALID_REQUEST" }, 400); }
}
