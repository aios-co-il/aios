import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

/** Trusted tenant for wa-gateway SSO: requested tenant when the user belongs to it, else default. */
export async function resolveSsoTenantId(
  db: SupabaseClient,
  userId: string,
  requestedTenantId: string | null,
): Promise<string | null> {
  if (requestedTenantId) {
    const { data: membership } = await db
      .from("tenant_users")
      .select("tenant_id")
      .eq("user_id", userId)
      .eq("tenant_id", requestedTenantId)
      .maybeSingle();
    if (membership?.tenant_id) {
      return requestedTenantId;
    }
  }

  const { data: fallbackTenantId, error } = await db.rpc("get_user_tenant_id", {
    _user_id: userId,
  });
  if (error) {
    console.error("[wa-gateway-sso] get_user_tenant_id failed", error.message);
    return null;
  }
  return typeof fallbackTenantId === "string" && fallbackTenantId.length > 0
    ? fallbackTenantId
    : null;
}

/** Puts tenant_id in app_metadata so the gateway JWT matches wa-gateway PR #14. */
export async function stampTenantOnAuthUser(
  db: SupabaseClient,
  userId: string,
  tenantId: string,
): Promise<boolean> {
  const { data, error: readError } = await db.auth.admin.getUserById(userId);
  if (readError || !data.user) {
    console.error(
      "[wa-gateway-sso] auth user read failed before tenant stamp",
      readError?.message ?? "no user",
    );
    return false;
  }

  const app_metadata = {
    ...(data.user.app_metadata ?? {}),
    tenant_id: tenantId,
  };
  const { error: writeError } = await db.auth.admin.updateUserById(userId, {
    app_metadata,
  });
  if (writeError) {
    console.error(
      "[wa-gateway-sso] tenant stamp on app_metadata failed",
      writeError.message,
    );
    return false;
  }
  return true;
}

/** Parses tenant_id from the POST body (current /t/<slug>/ tenant from the client). */
export async function readRequestedTenantId(
  req: Request,
): Promise<string | null> {
  try {
    const body = await req.clone().json();
    const raw = body?.tenant_id;
    return typeof raw === "string" && raw.length > 0 ? raw : null;
  } catch {
    return null;
  }
}
