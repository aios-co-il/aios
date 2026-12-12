export type DateRange = "today" | "yesterday" | "last_week" | "custom";

export type InputMode = "select" | "manual";

/** A lead the test can run on: a CRM row, or one read straight from Facebook. */
export interface TestLead {
  id: string;
  company_name?: string | null;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  source?: string | null;
  notes?: string | null;
  industry?: string | null;
  manychat_subscriber_id?: string | null;
  created_at: string;
  fromFacebook?: boolean;
  facebook_form_id?: string;
  facebook_leadgen_id?: string;
}

/** One test run's outcome, per lead (or the single WhatsApp / manual run). */
export interface FlowTestResult {
  leadId: string;
  leadName: string;
  success: boolean;
  data?: { results?: unknown } | null;
  error?: string;
}

/** The last WhatsApp message, shaped as the trigger's test data. */
export interface LastMessageData {
  sender_name: string;
  sender_phone: string;
  message_text: string;
  group_id: string | null;
  group_name: string | null;
  group_chat_id: string | null;
  contact_type: string;
  contact_id: string | null;
  contact_name: string;
  connection_user_id: string;
  direction: string | null;
  created_at: string | null;
  lead_id: string | null;
  client_id: string | null;
}

export interface ManualLeadInput {
  contact_name: string;
  company_name: string;
  phone: string;
  email: string;
  source: string;
  notes: string;
}

export const EMPTY_MANUAL_LEAD: ManualLeadInput = {
  contact_name: "",
  company_name: "",
  phone: "",
  email: "",
  source: "",
  notes: "",
};

/** A Facebook form field as the trigger stores it. */
export interface FacebookFormField {
  type: string;
  label: string;
  key: string;
}

/** The trigger settings the test reads (WhatsApp filters, Facebook form). */
export interface TestTriggerConfig {
  source_filter?: string;
  group_id?: string;
  connection_user_id?: string;
  keyword?: string;
  facebook_form_id?: string;
  facebook_form_name?: string;
  facebook_integration_id?: string;
  facebook_form_fields?: Array<FacebookFormField>;
}

export interface DateFilter {
  from: string;
  to: string | undefined;
}
