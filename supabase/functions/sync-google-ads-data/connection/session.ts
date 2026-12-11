import { isPermanentGoogleOAuthError } from "../../_shared/google-oauth/refresh-error.ts";
import { googleConfig, type SyncDb } from "../context.ts";
import type { AdsConnection, ConnectionSettings } from "./resolve.ts";

/** The connection in use and its current token; a refresh updates both. */
export type AdsSession = {
  admin: SyncDb;
  connection: AdsConnection;
  settings: ConnectionSettings;
  accessToken: string;
};

/** What a refresh did. */
export type RefreshResult = {
  ok: boolean;
  needsReauth?: boolean;
  error?: string;
};

/** A session over a connection that has an access token. */
export function openSession(
  admin: SyncDb,
  connection: AdsConnection,
): AdsSession {
  return {
    admin,
    connection,
    settings: connection.settings || {},
    accessToken: connection.api_key ?? "",
  };
}

/**
 * Refreshes the token when it expires within five minutes, or when forced
 * (after a 401). A connection without a refresh token (legacy) is left alone.
 */
export async function ensureFreshToken(
  session: AdsSession,
  force = false,
): Promise<RefreshResult> {
  const refreshTokenStr = session.settings?.refresh_token;
  if (!refreshTokenStr) {
    return { ok: true };
  }
  const expiresAtMs = session.settings?.expires_at
    ? new Date(session.settings.expires_at).getTime()
    : 0;
  const stale = !expiresAtMs || expiresAtMs < Date.now() + 5 * 60 * 1000;
  if (!force && !stale) {
    return { ok: true };
  }

  const { clientId, clientSecret } = googleConfig();
  const refreshResp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshTokenStr,
      grant_type: "refresh_token",
    }),
  });
  const refreshData = await refreshResp.json().catch(() => ({}));
  if (!refreshResp.ok || !refreshData.access_token) {
    return await recordRefreshFailure(session, refreshData);
  }

  session.accessToken = refreshData.access_token;
  const settings: ConnectionSettings = {
    ...session.settings,
    expires_at: new Date(
      Date.now() + refreshData.expires_in * 1000,
    ).toISOString(),
  };
  delete settings.needs_reauth;
  delete settings.last_auth_error;
  delete settings.last_auth_error_at;
  session.settings = settings;

  await session.admin
    .from("tenant_integrations")
    .update({ api_key: session.accessToken, is_active: true, settings })
    .eq("id", session.connection.id);
  return { ok: true };
}

/** Records the refresh error on the connection; a permanent one turns it off so the UI asks to reconnect. */
async function recordRefreshFailure(
  session: AdsSession,
  refreshData: { error?: string; error_description?: string },
): Promise<RefreshResult> {
  const err = refreshData?.error || "refresh_failed";
  const errDesc = refreshData?.error_description || "";
  const isPermanent = isPermanentGoogleOAuthError(err);
  await session.admin
    .from("tenant_integrations")
    .update({
      is_active: isPermanent ? false : session.connection.is_active,
      settings: {
        ...session.settings,
        needs_reauth: isPermanent
          ? true
          : session.settings?.needs_reauth || false,
        last_auth_error: `${err}${errDesc ? ": " + errDesc : ""}`,
        last_auth_error_at: new Date().toISOString(),
      },
    })
    .eq("id", session.connection.id);
  console.error("[sync-google-ads] token refresh failed:", err, errDesc);
  return { ok: false, needsReauth: isPermanent, error: errDesc || err };
}

/** Any Google Ads call goes through this, so a 401 forces a refresh and one retry. */
export async function adsFetch(
  session: AdsSession,
  url: string,
  init: RequestInit,
): Promise<Response> {
  const baseHeaders = { ...((init.headers as Record<string, string>) || {}) };
  let res = await fetch(url, {
    ...init,
    headers: { ...baseHeaders, Authorization: `Bearer ${session.accessToken}` },
  });
  if (res.status === 401) {
    const r = await ensureFreshToken(session, true);
    if (!r.ok) {
      // The original 401 surfaces; the caller reports needs_reauth.
      return res;
    }
    res = await fetch(url, {
      ...init,
      headers: {
        ...baseHeaders,
        Authorization: `Bearer ${session.accessToken}`,
      },
    });
  }
  return res;
}
