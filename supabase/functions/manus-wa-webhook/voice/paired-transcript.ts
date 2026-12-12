import {
  VOICE_STATUSES,
  buildVoiceMeta,
  formatVoiceMessageText,
  isVoicePlaceholder,
  stripVoiceMarker,
} from "../../_shared/wa-voice-resolve.ts";
import type { ManusPayload } from "../payload/types.ts";
import type { MediaAuth } from "./media.ts";
import type { VoiceResolveResult } from "./types.ts";
import { pairedVoicePayloads } from "./paired-payloads.ts";

// The Manus gateway currently emits hasMedia=true for voice notes without a URL,
// MIME type, or media object. The same WhatsApp message is also delivered to the
// connected Green API webhook, which downloads and transcribes it. Reuse that
// transcript by the provider message id — KEEP the 🎤 marker so Carmen knows
// this is a voice transcript (stripping it caused her to deny she can read voice).
/** Green API's transcript of the same voice note, waiting up to 20 s for it. */
export async function findPairedGreenTranscript(
  payload: ManusPayload,
  auth?: MediaAuth,
): Promise<string | null> {
  if (!auth?.supabase || !auth.tenantId) {
    return null;
  }
  const messageId = String(payload?.messageId || payload?.id || "").trim();
  if (!messageId) {
    return null;
  }

  for (let attempt = 0; attempt < 21; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    const { data } = await auth.supabase
      .from("chat_messages")
      .select("message_text")
      .eq("tenant_id", auth.tenantId)
      .eq("provider", "green_api")
      .eq("raw_provider_data->>idMessage", messageId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const raw = String(data?.message_text || "").trim();
    const text = stripVoiceMarker(raw);
    if (text && !isVoicePlaceholder(raw) && !isVoicePlaceholder(text)) {
      if (payload && typeof payload === "object") {
        pairedVoicePayloads.add(payload);
      }
      // Always re-apply 🎤 — Green rows already have it; keep Carmen context consistent.
      return formatVoiceMessageText({
        transcript: text,
        status: VOICE_STATUSES.OK,
        isVoice: true,
      });
    }
    // Green already wrote an explicit failure — surface it (don't keep waiting forever).
    if (raw && isVoicePlaceholder(raw) && /·/.test(raw) && attempt >= 3) {
      if (payload && typeof payload === "object") {
        pairedVoicePayloads.add(payload);
      }
      return raw;
    }
  }
  return null;
}

// URL-less Manus voice notes: reuse Green API transcript (keeps 🎤).
/** The voice note read from Green API's copy of it, or null when it has none. */
export async function pairedVoiceResult(
  payload: ManusPayload,
  messageId: string | null,
  url: string | null,
  auth?: MediaAuth,
): Promise<VoiceResolveResult | null> {
  const paired = await findPairedGreenTranscript(payload, auth);
  if (!paired) {
    return null;
  }
  if (isVoicePlaceholder(paired)) {
    const meta = buildVoiceMeta({
      status: VOICE_STATUSES.TRANSCRIPTION_FAILED,
      transcript: null,
      source: "green_api_pair",
      messageId,
      audioUrl: url,
      isVoice: true,
    });
    meta.message_text = paired;
    console.log("[manus-wa] voice resolve paired failure", {
      messageId,
      status: paired,
    });
    return { messageText: paired, isVoice: true, voiceMeta: meta };
  }
  const meta = buildVoiceMeta({
    status: VOICE_STATUSES.OK,
    transcript: stripVoiceMarker(paired),
    source: "green_api_pair",
    messageId,
    audioUrl: url,
    isVoice: true,
  });
  console.log("[manus-wa] voice resolve ok via green_api_pair", {
    messageId,
    len: paired.length,
  });
  return { messageText: paired, isVoice: true, voiceMeta: meta };
}
