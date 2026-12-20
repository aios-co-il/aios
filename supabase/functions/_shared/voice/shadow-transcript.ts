/**
 * Experiment (knowledge-hub hebrew-voiceover): when the edge secret
 * VOICE_TRANSCRIBE_SHADOW_MODEL names a model (e.g. gpt-4o-transcribe), the same
 * voice note is also sent to it with the same prompt, and both raw texts go to
 * voice_transcribe_shadow for comparison. The answer people get never changes.
 */
import type { DbClient } from "../supabase-clients.ts";
import { resolveOpenAIKey } from "../ai.ts";
import { requestWhisper } from "../openai/whisper.ts";

export type ShadowInput = {
  supabase?: DbClient;
  tenantId?: string;
  messageId?: string | null;
  audio: Blob;
  filename: string;
  prompt: string;
  whisperText: string | null;
  whisperMs: number;
};

/** The shadow model's name, or null when the experiment is off. */
export function shadowModel(): string | null {
  return (Deno.env.get("VOICE_TRANSCRIBE_SHADOW_MODEL") ?? "").trim() || null;
}

/** Runs the shadow model and records both texts. Best-effort, never throws. */
export async function recordShadowTranscript(
  input: ShadowInput,
  resolveKey: () => Promise<string | null> = resolveOpenAIKey,
): Promise<void> {
  const model = shadowModel();
  if (!model || !input.supabase || !input.tenantId) {
    return;
  }
  try {
    const key = await resolveKey();
    const started = Date.now();
    const j = key
      ? await requestWhisper(key, input.audio, input.filename, {
          model,
          language: "he",
          prompt: input.prompt,
        })
      : null;
    // tenant-scope: insert carries the caller's tenant_id
    await input.supabase.from("voice_transcribe_shadow").insert({
      tenant_id: input.tenantId,
      provider_message_id: input.messageId ?? null,
      model,
      whisper_text: input.whisperText,
      shadow_text: j?.text?.trim() || null,
      shadow_error: key ? (j ? null : "request_failed") : "no_openai_key",
      whisper_ms: input.whisperMs,
      shadow_ms: Date.now() - started,
    });
  } catch (e) {
    console.error("[voice-shadow] failed", e instanceof Error ? e.message : e);
  }
}
