/** The Carmen WhatsApp session trigger's settings, as the flow stores them. */
export interface CarmenSessionSettings {
  agent_id?: string;
  trigger_keywords?: Array<string>;
  /** Legacy single keyword, kept in sync with the first of trigger_keywords. */
  trigger_keyword?: string;
  carmen_instructions?: string;
  end_keyword?: string;
  session_timeout_minutes?: number;
  carmen_scope_mode?: string;
  /** Answers only leads with one of these response statuses; empty is every lead. */
  carmen_lead_response_statuses?: Array<string>;
  /** What a new lead gets first; only with the tenant_leads scope. */
  carmen_lead_first_message?: string;
  /** Sent an hour, a day and three days after a first message nobody answered. */
  carmen_lead_follow_up_hour?: string;
  carmen_lead_follow_up_day?: string;
  carmen_lead_follow_up_three_days?: string;
  /** Sent the day before a lead's meeting. */
  carmen_lead_meeting_reminder?: string;
  carmen_open_member_groups?: boolean;
  carmen_allowed_group_ids?: Array<string>;
  /** Legacy single group, read only when carmen_allowed_group_ids is empty. */
  carmen_allowed_group_id?: string;
  carmen_allowed_phones?: Array<string>;
  carmen_integration_id?: string;
  /** Legacy pin by connection owner, replaced by carmen_integration_id. */
  carmen_connection_user_id?: string;
}

/** Sets one setting of the step. */
export type CarmenConfigChange = (key: string, value: unknown) => void;

/** One part of the settings form: reads the settings, sets one at a time. */
export interface CarmenFieldProps {
  configuration: CarmenSessionSettings | undefined;
  onConfigChange: CarmenConfigChange;
}

/** A WhatsApp group the tenant can pin the session to. */
export interface CarmenGroupRow {
  id: string;
  group_name: string | null;
  group_chat_id: string | null;
}

/** A WhatsApp connection: the tenant's own, or one another tenant shared. */
export interface CarmenWaConnection {
  id: string;
  tenant_id: string;
  integration_type: string;
  settings: unknown;
  user_id: string | null;
  instance_id: string | null;
  display_name: string | null;
  /** The sharing tenant's name; null for the tenant's own connections. */
  shared_from_tenant_name: string | null;
}
