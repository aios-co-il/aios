// meeting-summary-sweep edge function; the flow is documented in handler.ts.
import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { createSummarySweepHandler } from "./handler.ts";
import { writeOverdueSummary } from "./fallback.ts";

Deno.serve(
  createSummarySweepHandler({
    // The cron sends Vault's key, which need not equal SUPABASE_SERVICE_ROLE_KEY
    // (aios#2227); the JWT gateway (verify_jwt = true) has already verified it.
    isServiceCaller: (req) =>
      isGatewayServiceRoleRequest(
        req.headers.get("Authorization"),
        projectServiceRoleKeys((name) => Deno.env.get(name)),
      ),
    createSupabase: serviceClient,
    writeSummary: writeOverdueSummary,
    waitUntil: (work) => EdgeRuntime.waitUntil(work),
  }),
);
