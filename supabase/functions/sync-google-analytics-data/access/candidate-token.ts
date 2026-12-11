import type { DbClient } from "../../_shared/supabase-clients.ts";
import { isStale } from "./fresh-token.ts";
import {
  type GaIntegration,
  type GaSettings,
  googleClient,
} from "./stored-connection.ts";

/**
 * A candidate connection's token, refreshed and saved when stale or forced.
 * Unlike the stored connection's refresh, any refusal just throws
 * `refresh_failed`, so the caller moves on to the next candidate.
 */
export async function candidateToken(
  supabase: DbClient,
  integ: GaIntegration,
  settingsObj: GaSettings,
  force = false,
): Promise<string> {
  let token = String(integ.api_key);
  const refreshToken = settingsObj?.refresh_token;
  if (!refreshToken) {
    return token;
  }
  if (!force && !isStale(settingsObj?.expires_at)) {
    return token;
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
  const refreshData = await refreshResponse.json();
  if (!refreshResponse.ok || !refreshData.access_token) {
    throw new Error("refresh_failed");
  }
  token = refreshData.access_token;
  settingsObj.expires_at = new Date(
    Date.now() + refreshData.expires_in * 1000,
  ).toISOString();
  delete settingsObj.needs_reauth;
  await supabase
    .from("tenant_integrations")
    .update({ api_key: token, settings: settingsObj })
    .eq("id", integ.id);
  return token;
}

/** Whether `token` can run a report on the property, with GA's error if not. */
export async function probePropertyAccess(
  propertyId: string,
  token: string,
): Promise<{ ok: boolean; message?: string }> {
  const probe = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        dateRanges: [{ startDate: "7daysAgo", endDate: "yesterday" }],
        metrics: [{ name: "sessions" }],
        limit: 1,
      }),
    },
  );
  const body = await probe.json().catch(() => ({}));
  if (body?.error) {
    return {
      ok: false,
      message: String(body.error.message || body.error.status || "error"),
    };
  }
  return { ok: true };
}
