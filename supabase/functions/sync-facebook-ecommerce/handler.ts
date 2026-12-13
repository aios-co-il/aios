/* eslint-disable @typescript-eslint/no-explicit-any */
import { redactSyncError } from "../_shared/ads-sync/redact.ts";
import { corsHeaders, json } from "./responses.ts";
import { syncEcommerceTable, type FailureRecorder } from "./sync/run.ts";

/**
 * Syncs one Facebook Ecommerce report table. An unexpected error is recorded
 * as a failed run once the table is known, and answered without the upstream
 * text's secrets.
 */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const failure: FailureRecorder = { record: null };
  try {
    return await syncEcommerceTable(req, failure);
  } catch (error: any) {
    console.error("Error in sync-facebook-ecommerce:", error);
    await failure.record?.(
      error instanceof Error ? error.message : String(error),
    );
    // Upstream errors can print the request URL, Meta access token included.
    return json({ error: redactSyncError(error?.message ?? error) }, 500);
  }
}
