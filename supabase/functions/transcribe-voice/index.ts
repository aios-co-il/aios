import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { hasAiKey } from "../_shared/ai.ts";
import { getCaller, getUserOpenAIKey } from "../_shared/userKey.ts";
import {
  MAX_TRANSCRIBE_AUDIO_BYTES,
  orgTranscribeKeyAllowed,
  transcribeClaimRefusal,
  transcribeDailyLimit,
} from "../_shared/carmen/voice-access.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { OrgKeyMissingError } from "../_shared/org-keys/missing-key.ts";
import { dictateForMember, dictateOnOwnKey } from "./dictate.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

/** 413 for audio over MAX_TRANSCRIBE_AUDIO_BYTES, logged with its size. */
function audioTooLarge(bytes: number): Response {
  console.warn("[transcribe-voice] rejected: audio too large", { bytes });
  return new Response(JSON.stringify({ error: "audio_too_large" }), {
    status: 413,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Speech-to-text for the app and the site's chats, corrected with the org's names.
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Refuse an oversized upload before reading it into memory.
    const declaredBytes = Number(req.headers.get("content-length") ?? "0");
    if (declaredBytes > MAX_TRANSCRIBE_AUDIO_BYTES + 64 * 1024) {
      return audioTooLarge(declaredBytes);
    }

    const formData = await req.formData();
    const audioFile = formData.get("audio") as File;
    const inputMode = String(formData.get("input_mode") || "");

    if (!audioFile) {
      return new Response(JSON.stringify({ error: "No audio file provided" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (audioFile.size > MAX_TRANSCRIBE_AUDIO_BYTES) {
      return audioTooLarge(audioFile.size);
    }

    // Personal-key users are billed on their own key; every other signed-in
    // user may try the org key (orgTranscribeKeyAllowed), quota checked below.
    const caller = await getCaller(req.headers.get("Authorization") || "");
    const userKey = caller ? await getUserOpenAIKey(caller.id) : null;
    if (!userKey && !orgTranscribeKeyAllowed(caller?.email)) {
      console.warn("[transcribe-voice] rejected: not signed in");
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!userKey && !(await hasAiKey())) {
      return new Response(
        JSON.stringify({
          error: "OpenAI key not configured (env secret or llm integration)",
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // The org key is billed to AIOS: only tenant members, within a daily quota.
    if (!userKey && caller) {
      const { data: claim, error: claimError } = await serviceClient().rpc(
        "claim_voice_transcription",
        {
          p_user_id: caller.id,
          p_daily_limit: transcribeDailyLimit(
            Deno.env.get("TRANSCRIBE_DAILY_LIMIT"),
          ),
        },
      );
      if (claimError) {
        throw new Error(
          `claim_voice_transcription failed: ${claimError.message}`,
        );
      }
      const refusal = transcribeClaimRefusal(claim);
      if (refusal) {
        console.warn("[transcribe-voice] rejected:", refusal.error, {
          user_id: caller.id,
        });
        return new Response(JSON.stringify({ error: refusal.error }), {
          status: refusal.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const dictation = userKey
      ? await dictateOnOwnKey(audioFile, userKey)
      : caller &&
        (await dictateForMember(
          audioFile,
          caller.id,
          String(formData.get("tenant_id") || "") || null,
        ));

    if (!dictation) {
      return new Response(JSON.stringify({ error: "Transcription failed" }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (inputMode === "transcribe_only") {
      console.log("[transcribe-voice] transcribe_only ok", {
        bytes: audioFile.size,
        chars: dictation.text.length,
      });
    }

    return new Response(JSON.stringify(dictation), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("❌ Error in transcribe-voice:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: error instanceof OrgKeyMissingError ? 403 : 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
