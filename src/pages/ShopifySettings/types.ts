export type ShopifyStoreRow = {
  id: string;
  tenant_id: string;
  shop_domain: string;
  store_name: string | null;
  admin_access_token: string;
  is_active: boolean;
  sync_enabled: boolean;
  last_sync_at: string | null;
  client_id: string | null;
};

export type ClientOpt = { id: string; name: string };
