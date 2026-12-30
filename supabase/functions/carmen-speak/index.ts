// Carmen voice-OUT for the in-app chat. Takes text, returns spoken audio bytes
// (MP3 — universally playable by the browser <audio> element). The frontend
// calls this to let Carmen "talk back" in the internal chat.
//
// POST body: { text: string, voice?: string, provider?: 'openai' | 'elevenlabs', instructions?: string,
// tenant_id?: string } (without a tenant, the caller's active one)
// Response: audio/mpeg bytes (or JSON error).
import { elevenSpeak } from "./eleven-speak.ts";
import { aiSpeak } from "../_shared/ai.ts";
import { getCaller, getUserOpenAIKey } from "../_shared/userKey.ts";
import { appVoiceKeys } from "../_shared/org-keys/app-voice.ts";
import { claimAiosKeyUse } from "../_shared/org-keys/daily-uses.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { OrgKeyMissingError } from "../_shared/org-keys/missing-key.ts";
import { speakable } from "../_shared/carmen/speech/speakable.ts";
import { SPEECH_VOICES } from "../_shared/carmen/voices/voice-choice.ts";

// Style steering for the speech model — native-sounding Israeli Hebrew.
const HEBREW_STEERING =
  "Speak natural, warm Israeli Hebrew with a native accent. " +
  "Sound like a sharp, friendly assistant: direct, confident, lightly upbeat. " +
  "Natural conversational pacing, short pauses between sentences, never robotic.";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** A refusal whose message the app shows as it is. */
function refused(error: string, message: string, status = 403): Response {
  return new Response(JSON.stringify({ error, message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Strip markdown / emoji noise so the TTS reads clean prose, not syntax.
function cleanForSpeech(raw: string): string {
  return (raw || "")
    .replace(/```[\s\S]*?```/g, " ") // code blocks
    .replace(/`([^`]+)`/g, "$1") // inline code
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ") // images
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // links → keep label
    .replace(/[*_#>~|]/g, " ") // md punctuation
    .replace(/\s{2,}/g, " ")
    .trim();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { text, voice, provider, instructions, tenant_id } = await req.json();
    const selectedVoice =
      typeof voice === "string" && SPEECH_VOICES.has(voice) ? voice : "marin";
    const clean = cleanForSpeech(typeof text === "string" ? text : "");
    if (!clean) {
      return new Response(JSON.stringify({ error: "text is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Personal-key users are billed on their own key; the rest on the keys their org runs on.
    const caller = await getCaller(req.headers.get("Authorization") || "");
    const userKey = caller ? await getUserOpenAIKey(caller.id) : null;
    const shared =
      caller && !userKey ? await appVoiceKeys(caller, tenant_id) : null;
    if (!userKey && (!shared || shared.payer === "none")) {
      return refused(
        "personal_key_required",
        "כדי להשתמש בקול של כרמן יש להזין API key אישי בפרופיל",
      );
    }
    if (
      shared?.payer === "aios" &&
      shared.tenantId &&
      !(await claimAiosKeyUse(serviceClient(), shared.tenantId, "speech"))
    ) {
      return refused(
        "daily_limit_reached",
        "הארגון הגיע למכסת ההקראות היומית. אפשר לנסות שוב מחר.",
        429,
      );
    }
    const org = shared?.payer === "org" ? shared : null;
    if (org && !org.openai) {
      const missing = new OrgKeyMissingError("OpenAI");
      return refused(missing.code, missing.message);
    }
    const openAiKey = userKey ?? org?.openai;

    // mp3 plays everywhere; marin = the same voice as Carmen's live (Realtime)
    // conversations, so typed chat and voice chat sound like one person.
    // marin is newer than most TTS voices — if the TTS endpoint rejects it,
    // retry with shimmer rather than going silent.
    const ttsOpts = {
      format: "mp3" as const,
      instructions:
        typeof instructions === "string" && instructions
          ? instructions
          : HEBREW_STEERING,
      ...(openAiKey ? { key: openAiKey } : {}),
    };
    const said = await speakable(clean);
    let audio: Uint8Array | null = null;
    if (provider === "elevenlabs" && !userKey) {
      audio = await elevenSpeak(
        said,
        org ? org.elevenLabs : Deno.env.get("ELEVENLABS_API_KEY"),
      );
    }
    if (!audio) {
      audio = await aiSpeak(said, { ...ttsOpts, voice: selectedVoice });
    }
    if (!audio && selectedVoice === "marin") {
      console.warn("[carmen-speak] marin failed, falling back to shimmer");
      audio = await aiSpeak(said, { ...ttsOpts, voice: "shimmer" });
    }
    if (!audio) {
      return new Response(
        JSON.stringify({ error: "TTS failed (check OPENAI_API_KEY)" }),
        {
          status: 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    return new Response(audio, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return new Response(
      JSON.stringify({
        error: e instanceof Error ? e.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
