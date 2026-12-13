/** The WhatsApp message trigger's settings, as the flow stores them. */
export interface WhatsAppTriggerSettings {
  source_filter?: string;
  group_id?: string;
  selected_group_ids?: Array<string>;
  excluded_group_ids?: Array<string>;
  tag_id?: string;
  allowed_phones?: Array<string>;
  keyword?: string;
  connection_user_id?: string;
}

export interface TriggerGroupRow {
  id: string;
  group_name: string;
}

/** Sets one setting of the step. */
export type TriggerConfigChange = (key: string, value: unknown) => void;
