import { requireIntegrationManager } from "../_shared/integration-manager-auth.ts";
import { normalizeShopDomain } from "../_shared/shopify/domain.ts";
import { verifyShopAccess } from "../_shared/shopify/verify-shop.ts";
import { corsHeaders } from "../_shared/cors.ts";
import type { serviceClient } from "../_shared/supabase-clients.ts";
import { resolveActingTenantId } from "./store-actions.ts";

type Admin = ReturnType<typeof serviceClient>;

export async function testStoreConnection(
  admin: Admin,
  userId: string,
  body: {
    store_id?: string;
    shop_domain?: string;
    admin_access_token?: string;
  },
): Promise<Response> {
  const tenantId = await resolveActingTenantId(admin, userId);
  await requireIntegrationManager(admin, userId, tenantId);

  let shopDomain = body.shop_domain
    ? normalizeShopDomain(body.shop_domain)
    : "";
  let token = body.admin_access_token ?? "";

  if (body.store_id) {
    const { data: store, error } = await admin
      .from("shopify_stores")
      .select("id, tenant_id, shop_domain")
      .eq("id", body.store_id)
      .maybeSingle();
    if (error) {
      throw error;
    }
    if (!store || store.tenant_id !== tenantId) {
      return jsonResponse({ error: "store_not_found" }, 404);
    }
    shopDomain = store.shop_domain;
    // tenant-scope: store row verified to caller tenant above
    const { data: secret, error: secErr } = await admin
      .from("shopify_store_secrets")
      .select("admin_access_token")
      .eq("store_id", store.id)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (secErr) {
      throw secErr;
    }
    token = secret?.admin_access_token ?? "";
  }

  if (!shopDomain || !token) {
    return jsonResponse(
      {
        error: "provide store_id or shop_domain with admin_access_token",
      },
      400,
    );
  }

  const shop = await verifyShopAccess(shopDomain, token);
  return jsonResponse({
    success: true,
    shop_name: shop.name,
    shop_domain: shopDomain,
  });
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
