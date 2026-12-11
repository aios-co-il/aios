// meeting-summary-sweep edge function; the flow is documented in handler.ts.
import { serviceClient } from "../_shared/supabase-clients.ts";
import { createSummarySweepHandler } from "./handler.ts";
import { writeOverdueSummary } from "./fallback.ts";

Deno.serve(
  createSummarySweepHandler({
    serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? null,
    createSupabase: serviceClient,
    writeSummary: writeOverdueSummary,
    waitUntil: (work) => EdgeRuntime.waitUntil(work),
  }),
);
