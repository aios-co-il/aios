/**
 * Who is resyncing: the signed-in user, who must belong to the requested
 * tenant, and the request's tag, reset and delay. Uses the service-role client.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { refuseUnlessTenantMember } from "../_shared/auth/tenant-member-gate.ts";
import { corsHeaders, respond } from "./respond.ts";

/** The service-role client the resync reads and writes with. */
function serviceClient(url: string, key: string) {
  return createClient(url, key);
}

export type SyncClient = ReturnType<typeof serviceClient>;

export type SyncRequest = {
  supabase: SyncClient;
  tenantId: string;
  tagId: number;
  resetFirst: boolean;
  delayMs: number;
};

/** The sync request, or the answer that refuses it. */
export async function resolveSyncRequest(
  req: Request,
): Promise<SyncRequest | Response> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") as string;
  const supabase = serviceClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") as string,
  );
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return respond({ error: "Missing authorization header" }, 401);
  }
  const userClient = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_ANON_KEY") as string,
    { global: { headers: { Authorization: authHeader } } },
  );
  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();
  if (authError || !user) {
    return respond({ error: "Unauthorized" }, 401);
  }
  const {
    tenantId,
    tagId = 79380109,
    resetFirst = false,
    delayMs = 10000,
  } = await req.json();
  if (!tenantId) {
    return respond({ error: "Missing tenantId" }, 400);
  }
  const refused = await refuseUnlessTenantMember(
    supabase,
    tenantId,
    user.id,
    corsHeaders,
  );
  if (refused) {
    return refused;
  }
  return { supabase, tenantId, tagId, resetFirst, delayMs };
}
