// project-reply-watchdog edge function; the flow is documented in handler.ts.
import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { createWatchdogHandler, watchdogEnabled } from "./handler.ts";
import { reportGrokSilence } from "./grok-silence.ts";
import { resendParked } from "./parked.ts";
import { takeOver } from "./takeover.ts";

Deno.serve(
  createWatchdogHandler({
    // The cron sends Vault's key, which the JWT gateway (verify_jwt = true) has verified.
    isServiceCaller: (req) =>
      isGatewayServiceRoleRequest(
        req.headers.get("Authorization"),
        projectServiceRoleKeys((name) => Deno.env.get(name)),
      ),
    enabled: () => watchdogEnabled(),
    createSupabase: serviceClient,
    takeOver: (sb, request, run) => takeOver(sb, request, run),
    reportSilence: reportGrokSilence,
    resendParked: (sb, now) => resendParked(sb, now),
  }),
);
