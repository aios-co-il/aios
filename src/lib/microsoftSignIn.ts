import { supabase } from "@/integrations/supabase/client";

/** Starts Supabase Auth's Azure (Microsoft) redirect; work/school and personal accounts both sign in. */
export async function signInWithMicrosoft(redirectTo: string) {
  // Azure sends no email claim unless the "email" scope is asked for, and Supabase needs one.
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "azure",
    options: { redirectTo, scopes: "email" },
  });

  if (error) {
    throw error;
  }
}
