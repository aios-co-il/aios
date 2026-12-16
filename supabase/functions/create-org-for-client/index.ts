// create-org-for-client — see run-handler.ts for the request flow.

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { corsHeaders, json } from "./respond.ts";
import { runCreateOrgForClient } from "./run-handler.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    return await runCreateOrgForClient(req);
  } catch (err: any) {
    console.error("create-org-for-client error:", err);
    return json({ error: err?.message || "Internal server error" }, 500);
  }
});
