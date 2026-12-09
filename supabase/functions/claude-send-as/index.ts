// claude-send-as edge function; the request flow is documented in handler.ts.
import { serviceClient } from "../_shared/supabase-clients.ts";
import { createClaudeSendAsHandler, functionCaller } from "./handler.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

Deno.serve(
  createClaudeSendAsHandler({
    serviceRoleKey,
    bearerSecret: Deno.env.get("CLAUDE_MCP_BEARER") ?? null,
    db: serviceClient(),
    callFunction: functionCaller(supabaseUrl, serviceRoleKey),
  }),
);
