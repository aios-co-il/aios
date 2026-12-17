export interface WordPressSite {
  id: string;
  tenant_id: string;
  site_url: string;
  username: string;
  app_password: string;
  site_name: string | null;
  is_active: boolean;
  woocommerce_enabled: boolean;
  woocommerce_consumer_key: string | null;
  woocommerce_consumer_secret: string | null;
  woo_last_sync_at: string | null;
  woo_sync_enabled: boolean;
  client_id: string | null;
  agency_id: string | null;
  notes: string | null;
  created_at: string;
  campaign_url_mapping?: Record<string, string> | null;
  campaign_form_mapping?: Record<string, string> | null;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
}

export interface Client {
  id: string;
  name: string;
  tenant_id?: string | null;
  tenant_name?: string;
}

export interface AgencyOpt {
  id: string;
  name: string;
  tenant_id: string | null;
  tenant_name?: string;
  /** Tenants that reach this agency via agency_tenant_access (may differ from owner). */
  shared_with_tenant_ids?: Array<string>;
}
