/** The WhatsApp message trigger's settings, as the flow stores them. */
export interface WhatsAppTriggerSettings {
  source_filter?: string;
  group_id?: string;
  selected_group_ids?: Array<string>;
  excluded_group_ids?: Array<string>;
  tag_id?: string;
  allowed_phones?: Array<string>;
  keyword?: string;
  /** "addressed": the message must speak to the person the keywords name. */
  keyword_match?: "contains" | "addressed";
  /** That person's numbers, comma separated: tagging one matches. */
  mention_phones?: string;
  connection_user_id?: string;
}

export interface TriggerGroupRow {
  id: string;
  group_name: string;
}

/** Sets one setting of the step. */
export type TriggerConfigChange = (key: string, value: unknown) => void;
