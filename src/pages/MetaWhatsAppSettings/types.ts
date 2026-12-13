/** What meta-whatsapp-auth's `config` action returns for the Embedded Signup button. */
export type MetaConfig = {
  app_id: string;
  configuration_id: string;
  graph_version: string;
  has_saved_token?: boolean;
  saved_token_last_4?: string | null;
  saved_token_updated_at?: string | null;
};

/** How Embedded Signup onboards the number. */
export type SignupMode = "new_number" | "coexistence";

/** A WhatsApp Business Account and its numbers, as list_assets returns it. */
export type MetaAsset = {
  waba_id: string;
  name: string | null;
  error?: string;
  subscribed_apps?: Array<{ id: string; name: string | null }> | null;
  phone_numbers: Array<{
    id: string;
    display_phone_number: string | null;
    verified_name: string | null;
    quality_rating: string | null;
    platform_type: string | null;
    is_on_biz_app: boolean;
  }>;
};

/** A connected official WhatsApp line (a tenant_integrations row). */
export type Integration = {
  id: string;
  user_id: string | null;
  display_name: string | null;
  is_active: boolean;
  connection_visibility?: string | null;
  settings: {
    /** "kapso" for a line connected through Kapso; unset for a direct Meta line. */
    provider?: "kapso";
    waba_id?: string;
    phone_number_id?: string;
    display_phone_number?: string;
    verified_name?: string;
    quality_rating?: string;
    platform_type?: string;
    coexistence_enabled?: boolean;
    history_sync_progress?: number;
    history_sync_error?: string | null;
    warm_auto_reply_enabled?: boolean;
    warm_auto_reply_text?: string;
  } | null;
};
