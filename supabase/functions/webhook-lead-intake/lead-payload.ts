export interface LeadPayload {
  company_name?: string;
  contact_name?: string;
  email?: string;
  phone?: string;
  source?: string;
  campaign_name?: string;
  notes?: string;
  monthly_budget?: number;
  three_month_budget?: number;
  products?: string;
  industry?: string;
  agency_id?: string;
  client_id?: string;
  form_data?: Record<string, string>;
  manychat_subscriber_id?: string;
  tag_name?: string;
  tenant_slug?: string;
  tenant_id?: string;
  automation_id?: string;
  crm_intake?: boolean;
  create_crm_lead?: boolean;
}

export function pickCampaignName(
  body: Record<string, unknown> | null | undefined,
): string | undefined {
  if (!body) {
    return undefined;
  }
  const candidates = [
    body.campaign_name,
    body.campaign,
    body["קמפיין"],
    body["שם קמפיין"],
    body["שם הקמפיין"],
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }
  return undefined;
}
