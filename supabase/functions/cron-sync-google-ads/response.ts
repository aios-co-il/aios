import {
  countCronTables,
  cronRunResponse,
} from "../_shared/sync-cron/run-body.ts";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** A JSON response with the CORS headers. */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/**
 * This invocation's answer: tables synced (or a Make scenario started) and
 * failed, never a plain success when every table failed (AIO-342).
 */
export function runResponse(
  results: Array<{ status: string }>,
  extra: Record<string, unknown> = {},
): Response {
  const counts = countCronTables(results, {
    synced: ["synced", "triggered", "backfilled"],
    failed: ["error"],
  });
  return cronRunResponse(
    "cron-google-ads",
    counts,
    { ...extra, results },
    corsHeaders,
  );
}
