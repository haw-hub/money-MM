import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { requestOrigin } from "@/lib/security/http";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = requestOrigin(request);
  const next = url.searchParams.get("next") === "/reset-password" ? "/reset-password" : "/app";
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  if (supabaseConfig()) {
    const supabase = await createClient();
    const result = code ? await supabase.auth.exchangeCodeForSession(code)
      : tokenHash && (type === "signup" || type === "recovery" || type === "email")
        ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type }) : null;
    if (result && !result.error) {
      const response = NextResponse.redirect(new URL(type === "recovery" ? "/reset-password" : next, origin));
      response.headers.set("Cache-Control", "private, no-store");
      return response;
    }
  }
  return NextResponse.redirect(new URL("/login?error=expired", origin));
}
