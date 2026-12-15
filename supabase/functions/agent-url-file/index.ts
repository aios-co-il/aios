// agent-url-file edge function; the request flow is documented in handler.ts.
import { serviceClient } from "../_shared/supabase-clients.ts";
import { fileBucket, fileRows } from "./adapters.ts";
import { createAgentUrlFileHandler } from "./handler.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const sb = serviceClient();

Deno.serve(
  createAgentUrlFileHandler({
    rows: fileRows(sb),
    bucket: fileBucket(sb, supabaseUrl, serviceRoleKey),
    serviceRoleKey,
    bearerSecret: Deno.env.get("CLAUDE_MCP_BEARER") ?? null,
  }),
);
