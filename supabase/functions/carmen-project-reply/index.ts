// carmen-project-reply edge function; the request flow is documented in handler.ts.
import { serviceClient } from "../_shared/supabase-clients.ts";
import { createProjectReplyHandler } from "./handler.ts";
import { sendWhatsAppAnswer } from "../_shared/project-routes/whatsapp.ts";
import { sendWhatsAppVoice } from "../_shared/project-routes/voice.ts";
import { voiceNoteSpeaker } from "../_shared/carmen/voices/voice-note-speaker.ts";
import { preparedSpeaker } from "./speech/prepare.ts";

Deno.serve(
  createProjectReplyHandler({
    bearerSecret: Deno.env.get("CLAUDE_MCP_BEARER") ?? null,
    serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? null,
    createSupabase: serviceClient,
    sendWhatsApp: sendWhatsAppAnswer,
    sendWhatsAppVoice,
    speak: preparedSpeaker(voiceNoteSpeaker(), serviceClient),
  }),
);
