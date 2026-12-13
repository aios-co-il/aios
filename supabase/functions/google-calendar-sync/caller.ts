/** Which user a google-calendar-sync request syncs, and whether it may. */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { respond } from "./respond.ts";

/**
 * The user to sync: a body user_id when the caller sends the service-role
 * key, else the signed-in caller. Anything else is answered 401 or 403.
 */
export async function resolveUserId(
  req: Request,
  bodyUserId: string | null,
  supabaseUrl: string,
  serviceKey: string,
): Promise<{ userId: string } | Response> {
  const authHeader = req.headers.get("Authorization") || "";
  if (bodyUserId) {
    // Validate that the caller is service role when passing arbitrary user_id.
    if (!authHeader.includes(serviceKey)) {
      return respond({ error: "Forbidden" }, 403);
    }
    return { userId: bodyUserId };
  }
  const anonClient = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    { global: { headers: { Authorization: authHeader } } },
  );
  const {
    data: { user },
  } = await anonClient.auth.getUser();
  if (!user) {
    return respond({ error: "Unauthorized" }, 401);
  }
  return { userId: user.id };
}
