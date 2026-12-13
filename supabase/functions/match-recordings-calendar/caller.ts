import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { json } from "../_shared/http/cors-json.ts";

// Supabase projects that migrated to sb_secret keys may expose a different
// SUPABASE_SERVICE_ROLE_KEY to functions than the still-valid legacy
// service_role JWT. The gateway verifies this JWT before invocation
// (verify_jwt=true in config.toml), so its signed role claim is authoritative.
/** Whether the token is a service_role JWT. */
export function isServiceRoleJwt(token: string): boolean {
  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) {
      return false;
    }
    const base64 = payloadPart
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(payloadPart.length / 4) * 4, "=");
    const payload = JSON.parse(atob(base64));
    return payload?.role === "service_role";
  } catch {
    return false;
  }
}

/**
 * The user whose calendar is read first: a signed-in member of the tenant
 * (else 401/403), or body.user_id on a service call.
 */
export async function preferredCalendarUser(opts: {
  authHeader: string;
  isServiceCall: boolean;
  tenantId: string;
  bodyUserId: unknown;
  supabaseUrl: string;
}): Promise<{ userId: string | null } | Response> {
  if (opts.isServiceCall) {
    return {
      userId: typeof opts.bodyUserId === "string" ? opts.bodyUserId : null,
    };
  }
  const userClient = createClient(
    opts.supabaseUrl,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    {
      global: { headers: { Authorization: opts.authHeader } },
    },
  );
  const {
    data: { user },
  } = await userClient.auth.getUser();
  if (!user) {
    return json({ error: "Unauthorized" }, 401);
  }
  const { data: membership } = await userClient
    .from("tenant_users")
    .select("tenant_id")
    .eq("tenant_id", opts.tenantId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!membership) {
    return json({ error: "Forbidden" }, 403);
  }
  return { userId: user.id };
}
