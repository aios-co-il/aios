// meeting-summary-sweep edge function; the flow is documented in handler.ts.
import { serviceClient } from "../_shared/supabase-clients.ts";
import { sweepCallerAllowed } from "./caller.ts";
import { createSummarySweepHandler } from "./handler.ts";
import { markUnanswered } from "./unanswered.ts";

Deno.serve(
  createSummarySweepHandler({
    isServiceCaller: (req) => sweepCallerAllowed(req),
    createSupabase: serviceClient,
    markUnanswered,
    waitUntil: (work) => EdgeRuntime.waitUntil(work),
  }),
);
