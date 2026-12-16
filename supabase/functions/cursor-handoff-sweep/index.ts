import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";
import { cursorApiKey } from "../_shared/agent-channel/cursor-api.ts";
import { fetchCursorAgentStatus } from "../_shared/cursor-handoff/cursor-status.ts";
import { deliverCursorHandoffReply } from "../_shared/cursor-handoff/deliver-reply.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { createCursorHandoffSweepHandler } from "./handler.ts";

Deno.serve(
  createCursorHandoffSweepHandler({
    isServiceCaller: (req) =>
      isGatewayServiceRoleRequest(
        req.headers.get("Authorization"),
        projectServiceRoleKeys((name) => Deno.env.get(name)),
      ),
    getApiKey: () => cursorApiKey(),
    createSupabase: serviceClient,
    getAgentStatus: (apiKey, agentId) =>
      fetchCursorAgentStatus(apiKey, agentId),
    deliverReply: (sb, params) => deliverCursorHandoffReply(sb, params),
    now: () => Date.now(),
  }),
);
