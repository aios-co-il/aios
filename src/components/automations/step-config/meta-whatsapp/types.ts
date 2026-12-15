/** The Meta WhatsApp action's settings, as the flow stores them. */
export interface MetaWhatsAppActionSettings {
  meta_whatsapp_integration_id?: string;
  send_mode?: string;
  message_template?: string;
  template_name?: string;
  template_language?: string;
  template_variables?: unknown;
  phone_mode?: string;
  phone_field?: string;
  manual_phone?: string;
}

/** An active Meta WhatsApp connection the tenant owns or was granted. */
export interface MetaIntegrationRow {
  id: string;
  display_name: string | null;
  settings: unknown;
}

/** An approved template as meta-whatsapp-templates lists it. */
export interface MetaTemplateRow {
  name: string;
  language?: string;
  status?: string;
}

/** Sets one setting of the step. */
export type MetaConfigChange = (key: string, value: unknown) => void;

export type FieldOption = { key: string; label: string };
