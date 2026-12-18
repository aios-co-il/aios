/** One form's mapping in a lead ads integration's settings. */
export type FormMapping = {
  page_id?: string;
  agency_id?: string | null;
  client_id?: string | null;
  tag_id?: string | null;
  sales_person_id?: string | null;
  sales_person_ids?: Array<string>;
  field_mappings?: Record<string, string>;
  create_crm_lead?: boolean;
};

/** The settings of a facebook_lead_ads integration the webhook reads. */
export type LeadAdsSettings = {
  form_mappings?: Record<string, FormMapping>;
  page_subscriptions?: Record<string, unknown>;
  [key: string]: unknown;
};

/** A tenant_integrations row of type facebook_lead_ads. */
export type LeadgenIntegration = {
  id: string;
  tenant_id: string;
  api_key?: string | null;
  shared_from_integration_id?: string | null;
  settings?: unknown;
};

/** The integration's settings; anything but an object reads as empty. */
export function settingsOf(integration: LeadgenIntegration): LeadAdsSettings {
  const settings = integration.settings;
  return settings && typeof settings === "object"
    ? (settings as LeadAdsSettings)
    : {};
}
