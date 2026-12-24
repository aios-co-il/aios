// What the dispatch request may ask of the bot beyond joining: a link check, and live voice.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isSupportedMeetingUrl } from "../_shared/meeting-url.ts";
import { json } from "./http.ts";

/** The 400 answer for a link the bot cannot join, or null when it can. */
export function refuseUnsupportedUrl(
  meetingUrl: string,
  platform: string,
): Response | null {
  if (isSupportedMeetingUrl(meetingUrl)) {
    return null;
  }
  return json(
    {
      error:
        "קישור לא נתמך. נא להדביק קישור Zoom, Google Meet או Microsoft Teams.",
      platform,
    },
    400,
  );
}

/** How a speaking bot is set up for Recall; null for a silent recorder. */
export type VoiceSetup = {
  /** Extra session columns: empty for a silent recorder, so its insert is unchanged. */
  row: { voice_mode?: "turn" };
  bot: { webhookUrl: string } | null;
};

/**
 * Whether this meeting's bot may speak: only when the caller asks (`voice_mode`) and the
 * org's switch is on (tenants.meeting_voice_enabled); otherwise a silent recorder.
 */
export async function resolveVoice(
  admin: SupabaseClient,
  tenantId: string,
  requested: unknown,
): Promise<VoiceSetup | Response> {
  if (requested !== "turn") {
    return { row: {}, bot: null };
  }
  const { data } = await admin
    .from("tenants")
    .select("meeting_voice_enabled")
    .eq("id", tenantId)
    .maybeSingle();
  if (!data?.meeting_voice_enabled) {
    return json(
      { error: "Live meeting voice is not enabled for this organization" },
      403,
    );
  }
  const base = Deno.env.get("SUPABASE_URL");
  return {
    row: { voice_mode: "turn" },
    bot: { webhookUrl: `${base}/functions/v1/meeting-voice-webhook` },
  };
}
