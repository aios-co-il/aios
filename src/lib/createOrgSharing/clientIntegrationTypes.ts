import { CLIENT_CHANNELS } from "@/config/clientChannels";

const INTEGRATION_LABELS: Record<string, string> = {
  facebook_lead_ads: "Facebook Lead Ads",
  facebook_insights: "Facebook Insights",
  facebook_ecommerce: "Facebook Ecommerce",
  google_ads: "Google Ads",
  google_analytics: "Google Analytics",
  google_search_console: "Search Console",
  meta_whatsapp: "WhatsApp (Meta)",
  green_api: "WhatsApp (Green API)",
  manus_wa: "WhatsApp (Manus)",
  ahrefs: "Ahrefs",
  llm: "מפתח AI (LLM)",
  zoom: "Zoom",
  tiktok: "TikTok",
  telegram: "Telegram",
  paycall: "Paycall",
};

/** The integration's own name, else its type's label. */
export function integrationLabel(
  type: string,
  displayName?: string | null,
): string {
  return displayName || INTEGRATION_LABELS[type] || type;
}

/** Integration types the client's own fields and channels use. */
export function integrationTypesForClient(
  client: Record<string, unknown>,
): Set<string> {
  const types = new Set<string>();
  for (const channel of CLIENT_CHANNELS) {
    for (const table of channel.tables) {
      const fieldValue = client[table.requiresField];
      if (fieldValue) {
        types.add(table.integrationType);
      }
    }
    if (channel.showFacebookPages) {
      types.add("facebook_lead_ads");
    }
  }
  if (client.meta_ads_account_id) {
    types.add("facebook_lead_ads");
    types.add("facebook_insights");
  }
  if (client.google_ads_account_id) {
    types.add("google_ads");
  }
  if (client.ga_property_id) {
    types.add("google_analytics");
  }
  if (client.gsc_site_url) {
    types.add("google_search_console");
  }
  if (client.ahrefs_domain) {
    types.add("ahrefs");
  }
  return types;
}
