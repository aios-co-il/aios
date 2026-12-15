/** One ManyChat custom field the step fills before adding the tag. */
export interface ManyChatCustomField {
  field_id?: number;
  field_name?: string;
  value_template?: string;
}

/** The ManyChat WhatsApp action's settings, as the flow stores them. */
export interface ManyChatActionConfig {
  manychat_tag_id?: string | number;
  phone_mode?: string;
  phone_field?: string;
  custom_fields?: unknown;
  message_template?: string;
}

/** Sets one setting of the step. */
export type ManyChatConfigChange = (key: string, value: unknown) => void;
