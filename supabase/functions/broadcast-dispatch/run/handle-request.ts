// broadcast-dispatch: the time-bounded, throttled sender of the broadcast
// module, called every minute by pg_cron (see run/dispatch-run.ts).
import { serviceClient } from "../../_shared/supabase-clients.ts";
import { dispatchRun } from "./dispatch-run.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

/** Runs one dispatch and answers its summary. */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  const startedAt = Date.now();
  try {
    const summary = await dispatchRun(serviceClient(), startedAt);
    return new Response(
      JSON.stringify({ success: true, processed: summary.length, summary }),
      { status: 200, headers: corsHeaders },
    );
  } catch (e) {
    console.error("[broadcast-dispatch]", e);
    const message =
      e && typeof e === "object" && "message" in e ? e.message : undefined;
    return new Response(JSON.stringify({ error: String(message || e) }), {
      status: 500,
      headers: corsHeaders,
    });
  }
}
