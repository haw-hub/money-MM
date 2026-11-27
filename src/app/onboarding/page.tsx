import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { ProfileForm } from "@/components/account/profile-form";
export const dynamic = "force-dynamic";
export default async function Onboarding() {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.from("profiles").select("onboarding_completed_at").eq("id", user.id).single();
  if (error) throw new Error("Profile could not be loaded. Check database migrations.");
  if (data.onboarding_completed_at) redirect("/app");
  return <main className="account-page"><ProfileForm onboarding/></main>;
}
