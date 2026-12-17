/**
 * Columns authenticated browsers may read on carmen_project_routes (matches
 * column GRANT SELECT in 20261216180000_project_route_grok_bot.sql). Excludes
 * grok_webhook_secret_id — PostgREST rejects select('*') with 42501.
 */
const CARMEN_PROJECT_ROUTES_COLUMNS = [
  "id",
  "tenant_id",
  "owner_user_id",
  "trigger_word",
  "aliases",
  "label",
  "description",
  "cloud_session_id",
  "claude_project_id",
  "allowed_phones",
  "allowed_groups",
  "active",
  "created_at",
  "updated_at",
  "emoji",
  "is_default",
  "purpose",
  "session_failed_at",
  "engine",
  "grok_webhook_url",
  "grok_webhook_auth",
  "grok_webhook_signature_header",
  "grok_webhook_secret_last4",
] as const;

export const CARMEN_PROJECT_ROUTES_AUTHENTICATED_SELECT =
  CARMEN_PROJECT_ROUTES_COLUMNS.join(", ");

/** Never request Vault id from the browser. */
export const FORBIDDEN_GROK_CLIENT_COLUMNS = [
  "grok_webhook_secret_id",
] as const;

/**
 * Columns authenticated browsers may read on carmen_user_choices (no Vault id).
 * grok_webhook_secret_last4 is server-written; edge settings APIs surface it when needed.
 */
const CARMEN_USER_CHOICES_COLUMNS = [
  "tenant_id",
  "user_id",
  "brain_slug",
  "voice",
  "updated_at",
  "whatsapp_project_engine",
  "grok_webhook_url",
  "grok_webhook_auth",
  "grok_webhook_signature_header",
] as const;

export const CARMEN_USER_CHOICES_AUTHENTICATED_SELECT =
  CARMEN_USER_CHOICES_COLUMNS.join(", ");
