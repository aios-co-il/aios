/** The Green API / Manus WhatsApp action's settings, as the flow stores them. */
export interface GreenApiActionSettings {
  wa_provider?: string;
  green_api_mode?: string;
  green_api_integration_id?: string;
  external_instance_id?: string;
  external_api_token?: string;
  message_template?: string;
  media_type?: string;
  media_url?: string;
  media_filename?: string;
  phone_mode?: string;
  phone_field?: string;
  manual_phone?: string;
  group_id_field?: string;
  manual_group_id?: string;
  recipients?: unknown;
}

export type WaProvider = "green_api" | "manus_wa";

/** An active Green API or Manus connection of the tenant. */
export interface WaIntegrationRow {
  id: string;
  integration_type: string;
  settings: unknown;
  display_name?: string | null;
}

/** Sets one setting of the step. */
export type GreenApiConfigChange = (key: string, value: unknown) => void;

export type FieldOption = { key: string; label: string };
