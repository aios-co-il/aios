import {
  bearerFrom,
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../auth/edge-caller-auth.ts";
import { corsHeaders } from "../cors.ts";
type StoreLookupQuery = {
  eq: (col: string, val: string) => StoreLookupQuery;
  maybeSingle: () => Promise<{ data: { id: string } | null; error: unknown }>;
};

type SyncAuthDb = {
  from: (table: string) => {
    select: (cols: string) => StoreLookupQuery;
  };
  auth: {
    getUser: (jwt: string) => Promise<{
      data: { user: { id: string } } | { user: null };
      error: unknown;
    }>;
  };
  rpc: (
    fn: string,
    args: { _user_id: string },
  ) => Promise<{ data: unknown; error: unknown }>;
};

export type SyncShopifyScope =
  | { mode: "all_active" }
  | { mode: "tenant"; tenantId: string; storeId?: string };

type SyncBody = {
  store_id?: unknown;
  tenant_id?: unknown;
};

export async function authorizeSyncShopifyData(
  req: Request,
  body: SyncBody,
  admin: SyncAuthDb,
): Promise<SyncShopifyScope | Response> {
  const authHeader = req.headers.get("Authorization");
  const serviceKeys = projectServiceRoleKeys((name) => Deno.env.get(name));

  if (isGatewayServiceRoleRequest(authHeader, serviceKeys)) {
    return authorizeServiceSync(body, admin);
  }

  const jwt = bearerFrom(authHeader);
  if (!jwt) {
    return jsonError(401, "unauthorized");
  }

  const { data: authData, error: authError } = await admin.auth.getUser(jwt);
  if (authError || !authData.user) {
    return jsonError(401, "unauthorized");
  }

  const { data: tenantId, error: tenantError } = await admin.rpc(
    "get_user_tenant_id",
    { _user_id: authData.user.id },
  );
  if (tenantError) {
    throw tenantError;
  }
  if (typeof tenantId !== "string" || !tenantId) {
    return jsonError(403, "no_active_tenant");
  }

  const storeId =
    typeof body.store_id === "string" && body.store_id.trim()
      ? body.store_id.trim()
      : undefined;
  if (storeId) {
    const owned = await storeInTenant(admin, storeId, tenantId);
    if (!owned) {
      return jsonError(403, "forbidden");
    }
    return { mode: "tenant", tenantId, storeId };
  }

  return { mode: "tenant", tenantId };
}

async function authorizeServiceSync(
  body: SyncBody,
  admin: Pick<SyncAuthDb, "from">,
): Promise<SyncShopifyScope | Response> {
  const storeId =
    typeof body.store_id === "string" && body.store_id.trim()
      ? body.store_id.trim()
      : undefined;
  const tenantId =
    typeof body.tenant_id === "string" && body.tenant_id.trim()
      ? body.tenant_id.trim()
      : undefined;

  if (!storeId && !tenantId) {
    return { mode: "all_active" };
  }

  if (storeId && !tenantId) {
    return jsonError(400, "tenant_id required with store_id");
  }

  if (tenantId && !storeId) {
    return { mode: "tenant", tenantId };
  }

  if (storeId && tenantId) {
    const owned = await storeInTenant(admin, storeId, tenantId);
    if (!owned) {
      return jsonError(403, "forbidden");
    }
    return { mode: "tenant", tenantId, storeId };
  }

  return { mode: "all_active" };
}

async function storeInTenant(
  admin: Pick<SyncAuthDb, "from">,
  storeId: string,
  tenantId: string,
): Promise<boolean> {
  const { data, error } = await admin
    .from("shopify_stores")
    .select("id")
    .eq("id", storeId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return !!data?.id;
}

function jsonError(status: number, error: string): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
