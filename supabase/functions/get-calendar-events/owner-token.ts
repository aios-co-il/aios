// The calendar owner's live Google access token, refreshed when it expired.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { refreshGoogleAccessToken } from "../_shared/google-oauth/refresh-access-token.ts";
import { corsHeaders } from "../_shared/http/cors-json.ts";

/** A token to read with, or the 401 that asks the caller to reconnect. */
export type OwnerToken = { accessToken: string } | { reconnect: Response };

/** Reads the owner's stored token (service role, for cross-user access) and refreshes it when expired. */
export async function ownerAccessToken(
  serviceClient: SupabaseClient,
  calendarOwnerId: string,
  callerId: string,
): Promise<OwnerToken> {
  const { data: tokenData, error: tokenError } = await serviceClient
    .from("calendar_tokens")
    .select("*")
    .eq("user_id", calendarOwnerId)
    .single();
  if (tokenError || !tokenData) {
    throw new Error(
      "Calendar not connected. Please connect your Google Calendar first.",
    );
  }
  if (new Date(tokenData.expires_at) <= new Date()) {
    return await refreshOwnerToken(
      serviceClient,
      calendarOwnerId,
      callerId,
      tokenData.refresh_token,
    );
  }
  return { accessToken: tokenData.access_token };
}

/** Trades the refresh token and saves the new one; a dead grant asks to reconnect. */
async function refreshOwnerToken(
  serviceClient: SupabaseClient,
  calendarOwnerId: string,
  callerId: string,
  refreshToken: string,
): Promise<OwnerToken> {
  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
  if (!clientId || !clientSecret) {
    throw new Error("Missing Google OAuth credentials");
  }
  const refreshResponse = await refreshGoogleAccessToken(
    { clientId, clientSecret },
    refreshToken,
  );
  const refreshData = refreshResponse.data;
  if (!refreshData.access_token) {
    console.error("Token refresh failed:", refreshData);
    // If Google says the refresh token is invalid or revoked, ask client to reconnect
    if (
      refreshData.error === "invalid_grant" ||
      (refreshData.error_description &&
        String(refreshData.error_description).toLowerCase().includes("invalid"))
    ) {
      await clearDeadConnection(serviceClient, calendarOwnerId, callerId);
      return { reconnect: reconnectResponse() };
    }
    throw new Error(
      `Failed to refresh access token: ${refreshData.error || "Unknown error"}`,
    );
  }

  const accessToken = refreshData.access_token;
  // A missing expires_in gives an Invalid Date here, as it always has.
  const expiresIn = refreshData.expires_in as number;
  const newExpiresAt = new Date(Date.now() + expiresIn * 1000);
  await serviceClient
    .from("calendar_tokens")
    .update({
      access_token: accessToken,
      expires_at: newExpiresAt.toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", calendarOwnerId);
  return { accessToken };
}

/** Only the owner's own request clears their dead connection; a viewer never disconnects someone else. */
async function clearDeadConnection(
  serviceClient: SupabaseClient,
  calendarOwnerId: string,
  callerId: string,
): Promise<void> {
  try {
    if (calendarOwnerId === callerId) {
      const { error: deleteError } = await serviceClient
        .from("calendar_tokens")
        .delete()
        .eq("user_id", callerId);
      if (deleteError) {
        console.error(
          "Failed to clear the dead calendar connection:",
          deleteError.message,
        );
      }
    }
  } catch (cleanupError) {
    console.error("Failed to cleanup invalid calendar tokens", cleanupError);
  }
}

/** The 401 the calendar screen reads as "reconnect Google". */
function reconnectResponse(): Response {
  return new Response(
    JSON.stringify({
      success: false,
      needsReconnect: true,
      error: "invalid_grant",
      message:
        "Google calendar connection expired or was revoked. Please reconnect your calendar.",
    }),
    {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
}
