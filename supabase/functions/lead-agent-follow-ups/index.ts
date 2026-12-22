// lead-agent-follow-ups edge function; the flow is documented in handler.ts.
import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { createFollowUpsHandler } from "./handler.ts";

Deno.serve(
  createFollowUpsHandler({
    // The cron sends Vault's key, which the JWT gateway (verify_jwt = true) has verified.
    isServiceCaller: (req) =>
      isGatewayServiceRoleRequest(
        req.headers.get("Authorization"),
        projectServiceRoleKeys((name) => Deno.env.get(name)),
      ),
    createSupabase: serviceClient,
    fetchImpl: fetch,
    now: Date.now,
  }),
);
