// What the dispatch request may ask of the bot beyond joining: a link check, and live voice.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isSupportedMeetingUrl } from "../_shared/meeting-url.ts";
import type { VoiceBotConfig } from "../_shared/recall-voice.ts";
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
  row: {
    voice_mode?: "turn" | "live";
    voice_live_token_hash?: string;
    voice_live_picture_b64?: string;
  };
  bot: { webhookUrl: string } | null;
  /** The secret in a live page's URL (only its hash is stored). */
  liveToken?: string;
};

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Whether this meeting's bot may speak: only when the caller asks (`voice_mode` "turn" or
 * "live") and the org's switch is on (tenants.meeting_voice_enabled); otherwise a silent
 * recorder.
 */
export async function resolveVoice(
  admin: SupabaseClient,
  tenantId: string,
  requested: unknown,
): Promise<VoiceSetup | Response> {
  if (requested !== "turn" && requested !== "live") {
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
  if (requested === "live") {
    const liveToken = `${crypto.randomUUID()}${crypto.randomUUID()}`;
    const voice_live_token_hash = await sha256Hex(liveToken);
    return {
      row: { voice_mode: "live", voice_live_token_hash },
      bot: null,
      liveToken,
    };
  }
  const base = Deno.env.get("SUPABASE_URL");
  return {
    row: { voice_mode: "turn" },
    bot: { webhookUrl: `${base}/functions/v1/meeting-voice-webhook` },
  };
}

/** What Recall gets for this session: the transcript webhook, or the live page's URL. */
export function botVoice(
  setup: VoiceSetup,
  sessionId: string,
): VoiceBotConfig | null {
  if (!setup.liveToken) {
    return setup.bot;
  }
  const page = new URL("/meeting-live.html", Deno.env.get("APP_URL"));
  page.searchParams.set("s", sessionId);
  page.searchParams.set("t", setup.liveToken);
  page.searchParams.set("api", `${Deno.env.get("SUPABASE_URL")}/functions/v1`);
  return { liveUrl: page.toString() };
}

/** The session columns for this bot; a live one also keeps the picture the bot joins with. */
export async function rowWithPicture(
  setup: VoiceSetup,
  picture: Promise<string | null>,
): Promise<VoiceSetup["row"]> {
  if (setup.row.voice_mode !== "live") {
    return setup.row;
  }
  const b64 = await picture;
  return b64 ? { ...setup.row, voice_live_picture_b64: b64 } : setup.row;
}
