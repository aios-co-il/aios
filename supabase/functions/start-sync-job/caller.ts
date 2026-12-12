// Who starts the sync and for which tenant: the signed-in user, who must
// belong to the request's tenant, and the request's ManyChat tag and reset flag.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { refuseUnlessTenantMember } from "../_shared/auth/tenant-member-gate.ts";
import { corsHeaders, respond } from "./respond.ts";

/** The service-role client the sync job is created with. */
function serviceClient(url: string, key: string) {
  return createClient(url, key);
}

export type StartClient = ReturnType<typeof serviceClient>;

export type StartRequest = {
  supabase: StartClient;
  supabaseUrl: string;
  serviceKey: string;
  tenantId: string;
  tagId: unknown;
  resetFirst: unknown;
};

/** The start request, or the answer that refuses it. */
export async function resolveStartRequest(
  req: Request,
): Promise<StartRequest | Response> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = serviceClient(supabaseUrl, serviceKey);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return respond({ error: "Missing authorization header" }, 401);
  }
  const userClient = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();
  if (authError || !user) {
    return respond({ error: "Unauthorized" }, 401);
  }

  const { tenantId, tagId = 79380109, resetFirst = false } = await req.json();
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
  return { supabase, supabaseUrl, serviceKey, tenantId, tagId, resetFirst };
}
