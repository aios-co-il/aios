import { isPermanentGoogleOAuthError } from "../../_shared/google-oauth/refresh-error.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { googleClient, type StoredConnection } from "./stored-connection.ts";

type RefreshAnswer = {
  access_token?: string;
  expires_in?: number;
  error?: unknown;
  error_description?: unknown;
};

/**
 * The stored connection's token, refreshed first when it expires within five
 * minutes, has no expires_at, or `force` is set; a connection without a
 * refresh token keeps the token it has. A refresh is saved on the row.
 */
export async function ensureFreshToken(
  supabase: DbClient,
  connection: StoredConnection,
  force: boolean,
): Promise<string> {
  const { settings } = connection;
  const refreshToken = settings.refresh_token;
  if (!refreshToken) {
    // Nothing we can do — old connection without a refresh token.
    return connection.accessToken;
  }

  const stale = isStale(settings.expires_at);

  if (!force && !stale) {
    return connection.accessToken;
  }

  const { clientId, clientSecret } = googleClient();
  const refreshResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: String(refreshToken),
      grant_type: "refresh_token",
    }),
  });

  // A 5xx or proxy page is not JSON; it fails the run like any refusal.
  const refreshData: RefreshAnswer = await refreshResponse
    .json()
    .catch(() => ({}));

  if (!refreshResponse.ok || !refreshData.access_token) {
    return await failRefresh(
      supabase,
      connection,
      refreshResponse.status,
      refreshData,
    );
  }

  connection.accessToken = refreshData.access_token;
  settings.expires_at = new Date(
    Date.now() + Number(refreshData.expires_in) * 1000,
  ).toISOString();
  // Clear reauth flag on success.
  delete settings.needs_reauth;
  delete settings.last_auth_error;
  delete settings.last_auth_error_at;

  await supabase
    .from("tenant_integrations")
    .update({ api_key: connection.accessToken, settings })
    .eq("id", connection.integration.id);

  return connection.accessToken;
}

/** True when `expiresAt` is missing or within five minutes. */
export function isStale(expiresAt: unknown): boolean {
  const expiresMs = expiresAt ? dateMs(expiresAt) : 0;
  return !expiresMs || expiresMs < Date.now() + 5 * 60 * 1000;
}

/** A stored date as epoch ms, NaN when it is not one. */
function dateMs(value: unknown): number {
  return typeof value === "string" || typeof value === "number"
    ? new Date(value).getTime()
    : NaN;
}

/**
 * A refused token refresh fails this run. Only a permanent OAuth error
 * flags the connection needs_reauth, which opens a disconnect and Carmen's
 * lost-connection pulse alert (AIO-342); a 5xx or 429 leaves it connected.
 */
async function failRefresh(
  supabase: DbClient,
  connection: StoredConnection,
  status: number,
  refreshData: RefreshAnswer,
): Promise<never> {
  const reason = String(
    refreshData?.error || refreshData?.error_description || `http_${status}`,
  );
  if (!isPermanentGoogleOAuthError(refreshData?.error)) {
    throw new Error(`GOOGLE_TOKEN_REFRESH_FAILED (HTTP ${status}): ${reason}`);
  }
  const { error } = await supabase
    .from("tenant_integrations")
    .update({
      settings: {
        ...connection.settings,
        needs_reauth: true,
        last_auth_error: reason,
        last_auth_error_at: new Date().toISOString(),
      },
    })
    .eq("id", connection.integration.id);
  if (error) {
    console.error(
      "[sync-ga] needs_reauth not saved",
      connection.integration.id,
      error.message,
    );
  }
  throw new Error(
    "GOOGLE_AUTH_REVOKED: " +
      String(
        refreshData?.error_description ||
          refreshData?.error ||
          "Refresh token rejected by Google. Please reconnect Google Analytics.",
      ),
  );
}
