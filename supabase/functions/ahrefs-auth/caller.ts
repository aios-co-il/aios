import {
  createClient,
  type SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2";
import { json } from "./responses.ts";

/** The signed-in caller, their active tenant and a service-role client. */
export type Caller = {
  supabase: SupabaseClient;
  userId: string;
  tenantId: string;
};

/**
 * The caller of the request, or the answer that refuses it: no Authorization
 * header or an invalid session (401), no active tenant (400).
 */
export async function resolveCaller(req: Request): Promise<Caller | Response> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return json({ error: "No authorization header" }, 401);
  }
  const supabase = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
  const anonClient = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    { global: { headers: { Authorization: authHeader } } },
  );
  const {
    data: { user },
    error: userError,
  } = await anonClient.auth.getUser();
  if (userError || !user) {
    return json({ error: "Unauthorized" }, 401);
  }
  const { data: activeTenant } = await supabase
    .from("user_active_tenant")
    .select("tenant_id")
    .eq("user_id", user.id)
    .single();
  const tenantId = activeTenant?.tenant_id;
  if (!tenantId) {
    return json({ error: "No active tenant" }, 400);
  }
  return { supabase, userId: user.id, tenantId };
}
