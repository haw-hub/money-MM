import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import {cache} from 'react';

// React cache is scoped to one server render, never shared across users/requests.
export const requireUser = cache(async function requireUser() {
  if (!supabaseConfig()) redirect("/login");
  const supabase = await createClient();
  // getUser verifies with Supabase Auth, including account/session revocation.
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  return { supabase, user };
});
