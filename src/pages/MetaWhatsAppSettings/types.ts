/** What meta-whatsapp-auth's `config` action returns for the Embedded Signup button. */
export type MetaConfig = {
  app_id: string;
  configuration_id: string;
  graph_version: string;
  has_saved_token?: boolean;
  saved_token_last_4?: string | null;
  saved_token_updated_at?: string | null;
};
