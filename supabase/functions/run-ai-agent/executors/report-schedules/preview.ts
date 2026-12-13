import type { ToolExecutionContext } from "../../tool-context.ts";
import { asUuidOrNull } from "../../../_shared/uuid.ts";
import { reportShareUrl } from "../../../_shared/report-share-url.ts";
import { MCP_ONLY_ERROR } from "./surface.ts";

type PreviewArgs = { table_id?: string; run_id?: string };

const BUCKET = "report-shots";
const SIGNED_SECONDS = 60 * 60;

/**
 * A picture of a table report for review before anyone sends it: with
 * table_id, queues a render-worker report_shot of the table's active share
 * link; with run_id, that run's picture as a signed URL valid for an hour once
 * it is ready. Nothing is sent and no share link is created, so a table that
 * was never shared is refused.
 */
export async function executePreviewReportPicture(
  args: PreviewArgs,
  context: ToolExecutionContext,
) {
  // Like its send and schedule siblings, only the MCP tools reach it, so a
  // member's chat never pulls the picture of a client outside their scope.
  if (context.surface !== "agent_direct") {
    return { success: false, error: MCP_ONLY_ERROR };
  }
  const runId = args.run_id ? asUuidOrNull(args.run_id) : null;
  if (args.run_id && !runId) {
    return { success: false, error: "מזהה ריצה לא תקין" };
  }
  if (runId) {
    return await pictureOfRun(runId, context);
  }
  const tableId = asUuidOrNull(args.table_id);
  if (!tableId) {
    return { success: false, error: "צריך table_id או run_id תקינים" };
  }
  return await queuePicture(tableId, context);
}

async function queuePicture(tableId: string, context: ToolExecutionContext) {
  const { supabase, tenantId } = context;
  const { data: share, error } = await supabase
    .from("table_shares")
    .select("share_token")
    .eq("table_id", tableId)
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!share) {
    return {
      success: false,
      error:
        "לטבלה אין קישור שיתוף פעיל בארגון הזה. משתפים אותה מהטבלה (שיתוף) או יוצרים תזמון, ואז שוב",
    };
  }

  const shareUrl = reportShareUrl("table", share.share_token);
  const { data: run, error: runError } = await supabase
    .from("marketing_runs")
    .insert({
      tenant_id: tenantId,
      kind: "report_shot",
      status: "queued",
      input: { share_url: shareUrl },
    })
    .select("id")
    .single();
  if (runError) {
    throw runError;
  }
  return {
    success: true,
    status: "queued",
    run_id: run.id,
    share_url: shareUrl,
    message:
      "צילום הדוח בתור. בעוד כ-15 שניות קוראים שוב ל-preview_report_picture עם run_id ומקבלים קישור לתמונה.",
  };
}

async function pictureOfRun(runId: string, context: ToolExecutionContext) {
  const { supabase, tenantId } = context;
  const { data: run, error } = await supabase
    .from("marketing_runs")
    .select("id, status, output, error")
    .eq("id", runId)
    .eq("tenant_id", tenantId)
    .eq("kind", "report_shot")
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!run) {
    return { success: false, error: "ריצת צילום לא נמצאה בארגון הזה" };
  }
  if (run.status === "failed") {
    return {
      success: false,
      status: "failed",
      error: `הצילום נכשל: ${run.error ?? "בלי פירוט"}`,
    };
  }
  const output = (run.output ?? {}) as { image_path?: unknown };
  const path = typeof output.image_path === "string" ? output.image_path : "";
  // The worker stores pictures in the run tenant's folder; never sign another one.
  if (run.status !== "completed" || !path.startsWith(`${tenantId}/`)) {
    return {
      success: true,
      status: run.status,
      run_id: run.id,
      message: "הצילום עוד לא מוכן. קוראים שוב בעוד כמה שניות.",
    };
  }
  const { data: signed, error: signError } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, SIGNED_SECONDS);
  if (signError) {
    throw signError;
  }
  return {
    success: true,
    status: "completed",
    run_id: run.id,
    image_url: signed.signedUrl,
    expires_in_seconds: SIGNED_SECONDS,
    message: "התמונה לתצוגה מקדימה בלבד. שום דבר לא נשלח.",
  };
}
