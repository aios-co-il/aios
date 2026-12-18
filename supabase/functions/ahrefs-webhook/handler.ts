/**
 * ahrefs-webhook: stores Ahrefs reports (one or an array) posted by
 * fetch-ahrefs-snapshot. Only the service role may call it (caller-gate.ts).
 * Answers 200 when every report was saved, 207 when any failed.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isServiceCaller, unauthorizedResponse } from "./caller-gate.ts";
import { corsHeaders } from "./cors.ts";
import { processReport } from "./report/process.ts";
import type { ReportResult } from "./report/fields.ts";
import { json } from "./responses.ts";

/** Answers one webhook request. */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }
  if (!isServiceCaller(req)) {
    return unauthorizedResponse();
  }
  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const body = await req.json();
    const reports = Array.isArray(body) ? body : [body];
    const results: Array<ReportResult> = [];
    for (const report of reports) {
      results.push(await processReport(supabase, report));
    }
    const allSuccess = results.every((r) => r.success);
    return json(
      { success: allSuccess, processed: results.length, results },
      allSuccess ? 200 : 207,
    );
  } catch (error) {
    console.error("Error in ahrefs-webhook:", error);
    return json({ error: (error as Error).message }, 500);
  }
}
