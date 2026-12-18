// The signed-in caller's own client: its RLS decides which source client the
// caller may duplicate.
import {
  createClient,
  type SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { json } from "./http.ts";

/** A client acting as the caller, or a 401 when there is no valid user token. */
export async function callerClient(
  req: Request,
): Promise<SupabaseClient | Response> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return json({ error: "Unauthorized" }, 401);
  }
  const userClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: userRes, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userRes?.user) {
    return json({ error: "Unauthorized" }, 401);
  }
  return userClient;
}
