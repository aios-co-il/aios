// Who is dispatching the bot and for which tenant: the service key (Carmen,
// which names the tenant and the creator) or a signed-in user.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { json } from "./http.ts";

/** The dispatching user (null for some service calls) and the tenant. */
export interface Caller {
  userId: string | null;
  tenantId: string | null;
  /** True for the service key, which names its tenant itself. */
  isService: boolean;
}

/** The caller, or the 401 answer for a token that is not a signed-in user. */
export async function resolveCaller(
  authHeader: string,
  body: { tenant_id?: string; created_by?: string | null },
): Promise<Caller | Response> {
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const token = authHeader.replace(/^Bearer\s+/i, "");

  if (token === SERVICE_ROLE_KEY) {
    return {
      tenantId: body.tenant_id || null,
      userId: body.created_by || null,
      isService: true,
    };
  }

  const userClient = createClient(
    SUPABASE_URL,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    {
      global: { headers: { Authorization: authHeader } },
    },
  );
  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();
  if (authError || !user) {
    return json({ error: "Unauthorized" }, 401);
  }
  let tenantId = body.tenant_id || null;

  if (!tenantId) {
    const { data: active } = await userClient
      .from("user_active_tenant")
      .select("tenant_id")
      .eq("user_id", user.id)
      .maybeSingle();
    tenantId = active?.tenant_id || null;
  }
  return { userId: user.id, tenantId, isService: false };
}
