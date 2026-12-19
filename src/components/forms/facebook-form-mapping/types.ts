import type { LeadForm } from "../../../../supabase/functions/get-facebook-forms/graph";
/** One question of a Facebook lead form. */
export interface FormField {
  key: string;
  label: string;
  type: string;
}

/** The typed lead form returned by the integration endpoint. */
export type FacebookForm = LeadForm;

export type { FormMapping } from "./formMappings";
import type { FormMapping, StoredFormMapping } from "./formMappings";
export type SavedFormMapping = StoredFormMapping;

/** A Facebook page the token can reach. */
export interface FacebookPage {
  id: string;
  name: string;
  access_token?: string;
  /** Set instead of access_token when the server keeps the page's token. */
  has_token?: boolean;
}

/** The props of the form mapping section. */
export interface FacebookFormMappingProps {
  tenantId: string;
  integrationId: string | null;
  accessToken: string | null;
  agencies: Array<{ id: string; name: string }>;
  salesPeople: Array<{ id: string; full_name: string }>;
  tags: Array<{ id: string; name: string; color: string }>;
  sharedFromIntegrationId?: string | null;
}

/** The CRM fields a form question can map to. */
export const SYSTEM_FIELDS = [
  { value: "skip", label: "דלג על שדה זה" },
  { value: "contact_name", label: "שם איש קשר" },
  { value: "company_name", label: "שם חברה" },
  { value: "email", label: "אימייל" },
  { value: "phone", label: "טלפון" },
  { value: "notes", label: "הערות" },
  { value: "industry", label: "תעשייה" },
  { value: "products", label: "מוצרים" },
  { value: "campaign_name", label: "שם קמפיין" },
];

/** The CRM field each standard Facebook question maps to by default. */
export const DEFAULT_MAPPINGS: Record<string, string> = {
  full_name: "contact_name",
  email: "email",
  phone_number: "phone",
  company_name: "company_name",
};

/** Graph API Explorer with the permissions lead forms need. */
export const GRAPH_EXPLORER_URL = `https://developers.facebook.com/tools/explorer/?permissions=pages_show_list%2Cpages_manage_metadata%2Cpages_manage_ads%2Cleads_retrieval%2Cpages_read_engagement`;

/** The sales people of a mapping, legacy single id included. */
export function mappingSalesPersonIds(mapping: FormMapping): Array<string> {
  return (
    mapping.sales_person_ids ||
    (mapping.sales_person_id ? [mapping.sales_person_id] : [])
  );
}
