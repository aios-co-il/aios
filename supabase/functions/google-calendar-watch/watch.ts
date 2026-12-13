// Starts (or renews) the Google Calendar push channel of one user.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { refreshAccessTokenIfNeeded } from "../_shared/calendar-token.ts";
import { publicFunctionUrl } from "../_shared/public-api/url.ts";

/** Stops a prior push channel; a failure is logged and ignored. */
async function stopExistingChannel(
  accessToken: string,
  channelId: string,
  resourceId: string,
) {
  try {
    await fetch("https://www.googleapis.com/calendar/v3/channels/stop", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ id: channelId, resourceId }),
    });
  } catch (e) {
    console.warn("Failed to stop existing channel (ignored):", e);
  }
}

/**
 * Starts a push channel on the user's primary calendar and stores it on
 * calendar_tokens; a Google refusal is saved as watch_error.
 */
export async function startWatch(
  serviceClient: SupabaseClient,
  userId: string,
) {
  const { data: token, error } = await serviceClient
    .from("calendar_tokens")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !token) {
    return { ok: false, reason: "no_token" };
  }

  const { accessToken, needsReconnect } = await refreshAccessTokenIfNeeded(
    serviceClient,
    token,
  );
  if (needsReconnect) {
    return { ok: false, reason: "needs_reconnect" };
  }

  // Stop any prior channel so we don't accumulate them on Google's side.
  if (token.watch_channel_id && token.watch_resource_id) {
    await stopExistingChannel(
      accessToken,
      token.watch_channel_id,
      token.watch_resource_id,
    );
  }

  const channelId = crypto.randomUUID();
  const webhookUrl = publicFunctionUrl("google-calendar-webhook");

  const r = await fetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events/watch",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id: channelId,
        type: "web_hook",
        address: webhookUrl,
        // Max ~7 days; let Google pick its own expiration.
      }),
    },
  );
  const data = await r.json();
  if (!r.ok) {
    await serviceClient
      .from("calendar_tokens")
      .update({
        sync_status: "watch_error",
        sync_error: `${r.status}: ${JSON.stringify(data).slice(0, 300)}`,
      })
      .eq("user_id", userId);
    return { ok: false, reason: "google_error", status: r.status, body: data };
  }

  const expiresAt = data.expiration
    ? new Date(Number(data.expiration)).toISOString()
    : null;
  await serviceClient
    .from("calendar_tokens")
    .update({
      watch_channel_id: data.id || channelId,
      watch_resource_id: data.resourceId,
      watch_expires_at: expiresAt,
      sync_status: "watching",
      sync_error: null,
      needs_reconnect: false,
    })
    .eq("user_id", userId);

  return {
    ok: true,
    channelId: data.id || channelId,
    resourceId: data.resourceId,
    expiresAt,
  };
}
