// Whose calendar a task goes on and that user's live access token.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { refreshGoogleAccessToken } from "../_shared/google-oauth/refresh-access-token.ts";
import { tenantOwnerUserId } from "../_shared/staff-alert/tenant-owner.ts";

/** The calendar_tokens columns the refresh reads. */
export type CalendarToken = {
  access_token: string;
  refresh_token: string;
  expires_at: string;
};

/** The user linked to the task's campaigner, else the owner of the task's tenant; null when neither resolves. */
export async function resolveCalendarUser(
  supabase: SupabaseClient,
  campaignerId: string | null,
  tenantId: string,
): Promise<string | null> {
  let userId: string | null = null;
  if (campaignerId) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("campaigner_id", campaignerId)
      .maybeSingle();
    userId = profile?.id ?? null;
  }
  if (!userId) {
    userId = await ownerOf(supabase, tenantId);
  }
  return userId;
}

/** The task tenant's owner; a failed lookup resolves no one, as before. */
async function ownerOf(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<string | null> {
  try {
    return await tenantOwnerUserId(supabase, tenantId);
  } catch (err) {
    console.error(
      "[create-task-calendar-event] owner lookup failed:",
      err instanceof Error ? err.message : err,
    );
    return null;
  }
}

/** The stored access token, refreshed and saved first when it has expired. */
export async function liveAccessToken(
  supabase: SupabaseClient,
  userId: string,
  tokenData: CalendarToken,
): Promise<string> {
  if (new Date(tokenData.expires_at) <= new Date()) {
    return await refreshCalendarToken(supabase, userId, tokenData);
  }
  return tokenData.access_token;
}

/** Trades the refresh token for a new access token and saves it on the user's row. */
async function refreshCalendarToken(
  supabase: SupabaseClient,
  userId: string,
  tokenData: CalendarToken,
): Promise<string> {
  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
  if (!clientId || !clientSecret) {
    throw new Error("Missing Google OAuth credentials");
  }

  const r = await refreshGoogleAccessToken(
    { clientId, clientSecret },
    tokenData.refresh_token,
  );
  const j = r.data;
  if (!j.access_token) {
    throw new Error("Failed to refresh Google Calendar token");
  }

  const newExpiresAt = new Date(Date.now() + (j.expires_in ?? 3600) * 1000);
  await supabase
    .from("calendar_tokens")
    .update({
      access_token: j.access_token,
      expires_at: newExpiresAt.toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);

  return j.access_token;
}
