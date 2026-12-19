import { isRecord } from "../../supabase/functions/_shared/is-record.ts";
import type { Json } from "@/integrations/supabase/types";

/**
 * Client-safe helpers for tenant_integrations rows.
 *
 * Google OAuth integrations store access tokens in `api_key` and refresh tokens
 * in `settings.refresh_token`. Those must never reach the browser — only edge
 * functions (service role) should read them.
 *
 * Since 20261217235000, authenticated roles may only SELECT named columns on
 * tenant_integrations (not `api_key`). Browser code must use
 * TENANT_INTEGRATION_PUBLIC_COLUMNS for every read and for INSERT/UPDATE … RETURNING.
 */

export const GOOGLE_INTEGRATION_TYPES = new Set([
  "google_analytics",
  "google_search_console",
  "google_ads",
]);

const SENSITIVE_SETTINGS_KEYS = [
  "refresh_token",
  "access_token",
  "api_token",
  "api_key",
  "token",
] as const;

/**
 * Columns granted to authenticated on tenant_integrations (matches
 * 20261217235000_agencies_clients_rls_qa_followup.sql). PostgREST rejects
 * select('*') with 42501.
 */
export const TENANT_INTEGRATION_PUBLIC_COLUMNS =
  "id,tenant_id,user_id,integration_type,is_active,settings,display_name,connection_visibility,shared_from_integration_id,auto_sync_enabled,last_sync_at,created_at,updated_at,instance_id,company_id,api_token_last_4" as const;

/** Never request from the browser — use edge functions or write-only api_key on save. */
export const FORBIDDEN_TENANT_INTEGRATION_CLIENT_COLUMNS = ["api_key"] as const;

export type TenantIntegrationRow = {
  id: string;
  tenant_id: string;
  user_id?: string | null;
  integration_type: string;
  is_active?: boolean | null;
  api_key?: string | null;
  settings?: Json;
  display_name?: string | null;
  connection_visibility?: string | null;
  shared_from_integration_id?: string | null;
  auto_sync_enabled?: boolean | null;
  last_sync_at?: string | null;
  created_at?: string;
  updated_at?: string;
  instance_id?: string | null;
  company_id?: string | null;
  api_token_last_4?: string | null;
};

export type ClientIntegration = Omit<
  TenantIntegrationRow,
  "api_key" | "settings"
> & {
  settings?: unknown;
  has_credential: boolean;
  api_key?: string | null;
  _isOwn?: boolean;
  _sharedByName?: string | null;
};

/** Browser-safe projection for all integration types. */
export function getClientIntegrationSelect(_integrationType?: string) {
  return TENANT_INTEGRATION_PUBLIC_COLUMNS;
}

function settingsRecord(
  settings: TenantIntegrationRow["settings"],
): Record<string, unknown> | null {
  return settings && typeof settings === "object" && !Array.isArray(settings)
    ? (settings as Record<string, unknown>)
    : null;
}

export function integrationHasCredential(row: TenantIntegrationRow): boolean {
  const settings = settingsRecord(row.settings);

  if (GOOGLE_INTEGRATION_TYPES.has(row.integration_type)) {
    return !!(
      row.api_key ||
      settings?.refresh_token ||
      settings?.google_email ||
      settings?.connected_at
    );
  }

  return !!(
    row.api_key ||
    row.api_token_last_4 ||
    settings?.api_key ||
    settings?.api_token ||
    settings?.access_token ||
    settings?.connected_at ||
    settings?.page_id ||
    settings?.page_name ||
    settings?.instance_id
  );
}

export function sanitizeIntegrationSettings(
  settings: Record<string, unknown> | null | undefined,
  integrationType: string,
): Record<string, unknown> | null {
  if (!settings || typeof settings !== "object") {
    return settings ?? null;
  }
  if (!GOOGLE_INTEGRATION_TYPES.has(integrationType)) {
    const sanitized = { ...settings };
    for (const key of SENSITIVE_SETTINGS_KEYS) {
      delete sanitized[key];
    }
    return sanitized;
  }

  const sanitized = { ...settings };
  for (const key of SENSITIVE_SETTINGS_KEYS) {
    delete sanitized[key];
  }
  return sanitized;
}

export function toClientIntegration<T extends TenantIntegrationRow>(
  row: T,
  extras?: { _isOwn?: boolean; _sharedByName?: string | null },
): ClientIntegration {
  const has_credential = integrationHasCredential(row);

  const { api_key: _discardedApiKey, ...rest } = row;
  return {
    ...rest,
    id: row.id,
    tenant_id: row.tenant_id,
    integration_type: row.integration_type,
    has_credential,
    settings: sanitizeIntegrationSettings(
      row.settings as Record<string, unknown> | null | undefined,
      row.integration_type,
    ),
    ...(extras || {}),
  };
}

export function isGoogleIntegrationConnected(
  integration:
    { is_active?: boolean | null; has_credential?: boolean } | null | undefined,
): boolean {
  return !!(integration?.is_active && integration?.has_credential);
}

/** Accept optional string columns without coercing their stored values. */
function isNullableString(value: unknown) {
  return value === undefined || value === null || typeof value === "string";
}

/** Validate the selected integration identity before using the browser row. */
export function isTenantIntegrationRow(
  value: unknown,
): value is TenantIntegrationRow {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.id === "string" &&
    typeof value.tenant_id === "string" &&
    typeof value.integration_type === "string" &&
    isNullableString(value.user_id) &&
    (value.settings === undefined ||
      value.settings === null ||
      isRecord(value.settings))
  );
}
