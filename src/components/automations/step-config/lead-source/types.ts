import type { FacebookFormField } from "../../facebookFormTypes";

/** The lead trigger's settings, as the flow stores them. */
export interface LeadSourceSettings {
  facebook_integration_id?: string;
  facebook_page_id?: string;
  facebook_page_name?: string;
  facebook_form_id?: string;
  facebook_form_name?: string;
  facebook_form_fields?: Array<FacebookFormField>;
  sync_since_date?: string | null;
  client_id?: string | null;
}

/** A lead pulled for preview: its fields as {{key}} → value, and a label. */
export interface PulledLead {
  fields: Record<string, string>;
  name: string;
  date: string;
  id: string;
}

export type PullRange = "today" | "yesterday" | "last_week" | "all";

/** Sets one setting of the step. */
export type LeadSourceConfigChange = (key: string, value: unknown) => void;
