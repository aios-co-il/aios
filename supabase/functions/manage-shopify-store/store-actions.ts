import { requireIntegrationManager } from "../_shared/integration-manager-auth.ts";
import { normalizeShopDomain } from "../_shared/shopify/domain.ts";
import { verifyShopAccess } from "../_shared/shopify/verify-shop.ts";
import { corsHeaders } from "../_shared/cors.ts";
import type { serviceClient } from "../_shared/supabase-clients.ts";

type Admin = ReturnType<typeof serviceClient>;

export async function resolveActingTenantId(
  admin: Admin,
  userId: string,
): Promise<string> {
  const { data, error } = await admin.rpc("get_user_tenant_id", {
    _user_id: userId,
  });
  if (error) {
    throw error;
  }
  if (!data) {
    throw jsonResponse({ error: "no_tenant" }, 400);
  }
  return data as string;
}

export async function connectStore(
  admin: Admin,
  userId: string,
  body: {
    shop_domain: string;
    admin_access_token: string;
    store_name?: string;
    client_id?: string | null;
    agency_id?: string | null;
  },
) {
  const tenantId = await resolveActingTenantId(admin, userId);
  if (!body.shop_domain || !body.admin_access_token) {
    throw jsonResponse(
      { error: "shop_domain and admin_access_token required" },
      400,
    );
  }
  await requireIntegrationManager(admin, userId, tenantId);

  const shopDomain = normalizeShopDomain(body.shop_domain);
  await verifyShopAccess(shopDomain, body.admin_access_token);

  const now = new Date().toISOString();
  const { data: store, error: storeError } = await admin
    .from("shopify_stores")
    .upsert(
      {
        tenant_id: tenantId,
        shop_domain: shopDomain,
        store_name: body.store_name ?? shopDomain,
        client_id: body.client_id ?? null,
        agency_id: body.agency_id ?? null,
        is_active: true,
        sync_enabled: true,
        updated_at: now,
      },
      { onConflict: "tenant_id,shop_domain" },
    )
    .select("id, shop_domain, store_name")
    .single();
  if (storeError) {
    throw storeError;
  }

  const { error: secretError } = await admin
    .from("shopify_store_secrets")
    .upsert(
      {
        store_id: store.id,
        tenant_id: tenantId,
        admin_access_token: body.admin_access_token,
        updated_at: now,
      },
      { onConflict: "store_id" },
    );
  if (secretError) {
    throw secretError;
  }

  return jsonResponse({
    success: true,
    store_id: store.id,
    shop_domain: store.shop_domain,
  });
}

export async function disconnectStore(
  admin: Admin,
  userId: string,
  storeId: string,
) {
  if (!storeId) {
    throw jsonResponse({ error: "store_id required" }, 400);
  }
  const tenantId = await resolveActingTenantId(admin, userId);
  const { data: store, error } = await admin
    .from("shopify_stores")
    .select("id, tenant_id")
    .eq("id", storeId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!store || store.tenant_id !== tenantId) {
    throw jsonResponse({ error: "store_not_found" }, 404);
  }
  await requireIntegrationManager(admin, userId, tenantId);

  await admin.from("shopify_store_secrets").delete().eq("store_id", store.id);
  const { error: delError } = await admin
    .from("shopify_stores")
    .delete()
    .eq("id", store.id);
  if (delError) {
    throw delError;
  }
  return jsonResponse({ success: true, store_id: store.id });
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
