import type { SummaryDispatch } from "../_shared/meeting-summary-cursor.ts";
import { SUMMARY_THREAD_FAILED } from "../_shared/meeting-summary/summary-failure.ts";

/**
 * The response for a summary the org's Claude thread or Cursor Direct took over, or null when
 * this function should write the summary itself. An org with a summary thread never gets null:
 * when the thread did not take it, the user is told so. The error goes out with status 200, as
 * the screens show data.error and a failed status hides it. A failed Cursor dispatch is logged and never shown to
 * the user, as in the automatic pipeline: a broken Cursor setup must not block
 * a summary the model can write.
 */
export function cursorSummaryResponse(
  dispatched: SummaryDispatch,
  corsHeaders: Record<string, string>,
): Response | null {
  if (dispatched.ok) {
    return new Response(
      JSON.stringify({
        success: true,
        pending: true,
        channel: dispatched.writer ?? "cursor",
        conversation_id: dispatched.conversation_id,
        external_url: dispatched.external_url,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
  if (dispatched.reason === "thread_failed") {
    return new Response(JSON.stringify({ error: SUMMARY_THREAD_FAILED }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  if (dispatched.reason !== "not_configured") {
    console.error(
      "[summarize-recording] Cursor Direct summary was not sent; using the model:",
      dispatched.reason,
      dispatched.detail || "",
    );
  }
  return null;
}
