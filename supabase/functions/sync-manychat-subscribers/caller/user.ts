import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { json } from "../responses.ts";

/** The signed-in caller behind the Authorization header, or the 401 response to send. */
export async function callerUser(
  supabaseUrl: string,
  supabaseAnonKey: string,
  authHeader: string,
): Promise<{ id: string } | Response> {
  const authClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: userError,
  } = await authClient.auth.getUser();
  if (userError || !user) {
    console.error("Auth error:", userError);
    return json({ error: "Unauthorized" }, 401);
  }
  return user;
}
