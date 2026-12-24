import { z } from "npm:zod@3.25.76";
import { loadCarmenAgent } from "../../_shared/carmen/load-carmen-agent.ts";
import {
  VOICE_NOTE_VOICES,
  voiceByNameOrId,
} from "../../_shared/carmen/voices/voice-names.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { toolInputObjectSchema } from "../tool-input-schemas.ts";

type ChangeCarmenVoiceArgs = { voice?: string };

const inputSchema = toolInputObjectSchema.pipe(
  z.object({ voice: z.string({ required_error: "voice is required" }) }),
);

/**
 * Sets the voice the org's own Carmen speaks (ai_agents.voice), asked for by a manager of the
 * org. A name that is no voice changes nothing and answers with the voices there are.
 */
export async function executeChangeCarmenVoice(
  args: ChangeCarmenVoiceArgs,
  context: ToolExecutionContext,
) {
  const { supabase, tenantId, isManagerRole } = context;
  if (!isManagerRole) {
    return { error: "רק מנהל או בעלים של הארגון יכולים להחליף את הקול" };
  }
  const input = inputSchema.parse(args);
  const voice = voiceByNameOrId(input.voice);
  if (!voice) {
    return {
      error: `אין קול בשם "${input.voice}"`,
      available_voices: VOICE_NOTE_VOICES.map(({ label }) => label),
    };
  }
  const agent = await loadCarmenAgent(supabase, tenantId, {
    activeOnly: false,
  });
  if (!agent) {
    return { error: "לארגון הזה אין סוכנת ראשית" };
  }
  const { error } = await supabase
    .from("ai_agents")
    .update({ voice: voice.id })
    .eq("id", agent.id)
    .eq("tenant_id", tenantId);
  if (error) {
    throw error;
  }
  return { ok: true, voice: voice.label };
}
