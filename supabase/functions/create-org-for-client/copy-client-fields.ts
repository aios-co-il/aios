/** Client columns safe to copy into a new client-tenant org (no agency CRM internals). */
const CHILD_TENANT_CLIENT_FIELDS = [
  "name",
  "contact_name",
  "email",
  "phone",
  "industry",
  "website",
  "start_date",
  "end_date",
  "status",
  "tier",
  "services",
  "monthly_budget",
  "retainer",
  "monthly_fixed_expense",
  "is_seo_client",
  "is_ecommerce",
  "seo_keyword_relevance",
  "meta_ads_account_id",
  "google_ads_account_id",
  "ga_property_id",
  "gsc_site_url",
  "ahrefs_domain",
  "meta_ads_url",
  "google_ads_url",
  "meeting_weekday",
  "active_chat_provider",
  "pulse_no_results_days",
] as const;

export type ChildTenantClientField =
  (typeof CHILD_TENANT_CLIENT_FIELDS)[number];

/**
 * Picks only client-facing fields for copy_client_details. Agency pulse, notes,
 * campaigner assignment, WhatsApp group links and file folders stay in the agency tenant.
 */
export function pickClientFieldsForChildTenant(
  client: Record<string, unknown>,
): Record<string, unknown> {
  const picked: Record<string, unknown> = {};
  for (const key of CHILD_TENANT_CLIENT_FIELDS) {
    if (key in client) {
      picked[key] = client[key];
    }
  }
  return picked;
}
