/** One question of a Facebook lead form. */
export interface FormField {
  key: string;
  label: string;
  type: string;
}

/** A Facebook lead form with its questions. */
export interface FacebookForm {
  id: string;
  name: string;
  status: string;
  fields: Array<FormField>;
}

/** How one lead form's answers and leads are routed. */
export interface FormMapping {
  field_mappings: Record<string, string>;
  agency_id: string | null;
  client_id?: string | null;
  create_crm_lead?: boolean;
  sales_person_id: string | null; // legacy single
  sales_person_ids?: Array<string>; // new multi-select
  tag_id: string | null;
}

/** A saved mapping as stored in the integration settings. */
export type SavedFormMapping = FormMapping & {
  form_name?: string;
  page_id?: string;
  tag_id?: string;
};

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
