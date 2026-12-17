import { supabase } from "@/integrations/supabase/client";
import { normalizeShopDomain } from "./shopifyDomain";
import type { ShopifyStoreRow } from "./types";

export type StoreForm = {
  shopDomain: string;
  storeName: string;
  accessToken: string;
  syncEnabled: boolean;
  clientId: string;
  editing: ShopifyStoreRow | null;
};

export async function saveShopifyStore(tenantId: string, form: StoreForm) {
  const domain = normalizeShopDomain(form.shopDomain);
  if (!form.accessToken.trim() && !form.editing) {
    throw new Error("חובה להזין Admin API access token");
  }
  const payload: Record<string, unknown> = {
    tenant_id: tenantId,
    shop_domain: domain,
    store_name: form.storeName.trim() || null,
    sync_enabled: form.syncEnabled,
    is_active: true,
    client_id: form.clientId || null,
    updated_at: new Date().toISOString(),
  };
  if (form.accessToken.trim()) {
    payload.admin_access_token = form.accessToken.trim();
  }

  if (form.editing) {
    const { error } = await supabase
      .from("shopify_stores" as any)
      .update(payload)
      .eq("id", form.editing.id)
      .eq("tenant_id", tenantId);
    if (error) {
      throw error;
    }
    return;
  }

  const { error } = await supabase.from("shopify_stores" as any).insert({
    ...payload,
    admin_access_token: form.accessToken.trim(),
  });
  if (error) {
    throw error;
  }
}

export async function deleteShopifyStore(tenantId: string, id: string) {
  const { error } = await supabase
    .from("shopify_stores" as any)
    .delete()
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) {
    throw error;
  }
}
