// carmen-project-reply edge function; the request flow is documented in handler.ts.
import { serviceClient } from "../_shared/supabase-clients.ts";
import { createProjectReplyHandler } from "./handler.ts";
import { sendWhatsAppAnswer } from "../_shared/project-routes/whatsapp.ts";
import { sendWhatsAppVoice } from "../_shared/project-routes/voice.ts";
import { aiSpeak } from "../_shared/ai.ts";
import { DEFAULT_SPEECH_VOICE } from "../_shared/carmen/voices/voice-choice.ts";

Deno.serve(
  createProjectReplyHandler({
    bearerSecret: Deno.env.get("CLAUDE_MCP_BEARER") ?? null,
    serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? null,
    createSupabase: serviceClient,
    sendWhatsApp: sendWhatsAppAnswer,
    sendWhatsAppVoice,
    // aiSpeak takes no AbortSignal (ai.ts is past max-lines); the deadline still frees the text.
    speak: (text) =>
      aiSpeak(text, { voice: DEFAULT_SPEECH_VOICE, format: "opus" }),
  }),
);
