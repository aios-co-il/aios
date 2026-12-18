// The signed-in user placing the call, from the request's own JWT.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { json } from "./http.ts";

/** The calling user's id, or a 401 when there is no valid user token. */
export async function callerUserId(req: Request): Promise<string | Response> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return json({ error: "Unauthorized" }, 401);
  }
  const {
    data: { user },
  } = await createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  ).auth.getUser();
  return user ? user.id : json({ error: "Unauthorized" }, 401);
}
