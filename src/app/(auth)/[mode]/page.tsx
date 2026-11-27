import { notFound } from "next/navigation";
import { AuthForm, type AuthMode } from "@/components/auth/auth-form";
import { supabaseConfig } from "@/lib/supabase/config";
import { requireUser } from "@/lib/auth/session";

export default async function AuthPage({ params, searchParams }: { params: Promise<{ mode: string }>; searchParams: Promise<{ error?: string }> }) {
  const { mode } = await params;
  if (!["login", "register", "forgot-password", "reset-password"].includes(mode)) notFound();
  if (mode === "reset-password") await requireUser();
  const { error } = await searchParams;
  return <AuthForm mode={mode as AuthMode} configured={!!supabaseConfig()} googleEnabled={process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true"} expired={error === "expired"}/>;
}
