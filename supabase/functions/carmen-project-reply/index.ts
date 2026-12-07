// carmen-project-reply edge function; the request flow is documented in handler.ts.
import { serviceClient } from "../_shared/supabase-clients.ts";
import { createProjectReplyHandler } from "./handler.ts";
import {
  sendWhatsAppAnswer,
  sendWhatsAppVoice,
} from "../_shared/project-routes/whatsapp.ts";

Deno.serve(
  createProjectReplyHandler({
    bearerSecret: Deno.env.get("CLAUDE_MCP_BEARER") ?? null,
    serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? null,
    createSupabase: serviceClient,
    sendWhatsApp: sendWhatsAppAnswer,
    sendWhatsAppVoice,
  }),
);
