// DOCX upload, recording row, attachments, and meeting rename from a summary.
import { buildDocx } from "./docx.ts";
import { tenantSummaryKey } from "../meeting-summary-openrouter.ts";
import { applyMeetingDetailsFromSummary } from "../meeting-details/apply.ts";
import { persistRecordingSummary } from "./save-recording-summary.ts";
import type { SummaryExtras } from "./extras-parse.ts";

export interface SaveSummaryOptions {
  tenant_id: string;
  target_type: "client" | "lead" | "campaigner" | "agency";
  target_id: string;
  target_name: string;
  summary: string;
  recording_id?: string | null;
  created_by?: string | null;
  assign_client_from_summary?: boolean;
  model?: string | null;
  extras?: SummaryExtras | null;
}

export async function saveSummaryForTarget(
  // deno-lint-ignore no-explicit-any
  admin: any,
  opts: SaveSummaryOptions,
): Promise<{ fileUrl: string; fileName: string }> {
  const {
    tenant_id,
    target_type,
    target_id,
    target_name,
    summary,
    recording_id,
    created_by,
    assign_client_from_summary,
    model,
  } = opts;

  const dateStr = new Date().toLocaleDateString("he-IL");
  const docxBytes = buildDocx(
    summary,
    target_name,
    dateStr,
    recording_id ?? undefined,
  );

  const fileName = `summaries/${tenant_id}/${target_type}_${target_id}/${Date.now()}_summary.docx`;

  const { error: uploadError } = await admin.storage
    .from("recordings")
    .upload(fileName, docxBytes, {
      contentType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      upsert: false,
    });

  if (uploadError) {
    console.error("Upload error:", uploadError);
    throw new Error("שגיאה בשמירת הקובץ: " + uploadError.message);
  }

  const { data: urlData, error: urlError } = await admin.storage
    .from("recordings")
    .createSignedUrl(fileName, 60 * 60 * 24 * 365 * 10);
  if (urlError || !urlData) {
    throw new Error(
      "Failed to sign recording URL: " + (urlError?.message ?? ""),
    );
  }
  const fileUrl = urlData.signedUrl;

  const newAttachment = {
    name: `סיכום פגישה - ${dateStr}.docx`,
    url: fileUrl,
    type: "meeting_summary",
    created_at: new Date().toISOString(),
    created_by: created_by ?? null,
  };

  if (recording_id) {
    try {
      await persistRecordingSummary(admin, {
        tenantId: tenant_id,
        recordingId: recording_id,
        summary,
        fileUrl,
        model,
        extras: opts.extras,
      });
    } catch (recordingError) {
      const message =
        recordingError instanceof Error
          ? recordingError.message
          : String(recordingError);
      const { error: removeError } = await admin.storage
        .from("recordings")
        .remove([fileName]);
      if (removeError) {
        console.error("[meeting-summary] DOCX cleanup failed", {
          fileName,
          error: removeError.message,
        });
      }
      throw new Error(`saving the summary on the recording failed: ${message}`);
    }
  }

  if (target_type === "client" || target_type === "lead") {
    const table = target_type === "client" ? "clients" : "leads";
    const { data: targetData } = await admin
      .from(table)
      .select("attachments")
      .eq("id", target_id)
      .maybeSingle();

    // deno-lint-ignore no-explicit-any
    const currentAttachments = (targetData?.attachments as Array<any>) || [];
    const { error: updateError } = await admin
      .from(table)
      .update({ attachments: [...currentAttachments, newAttachment] })
      .eq("id", target_id);

    if (updateError) {
      console.error("Update attachments error:", updateError);
    }
  }

  if (recording_id) {
    await nameMeetingFromSummary(admin, {
      tenantId: tenant_id,
      recordingId: recording_id,
      summary,
      assignClient: !!assign_client_from_summary,
    });
  }

  return { fileUrl, fileName: newAttachment.name };
}

async function nameMeetingFromSummary(
  // deno-lint-ignore no-explicit-any
  admin: any,
  opts: {
    tenantId: string;
    recordingId: string;
    summary: string;
    assignClient: boolean;
  },
): Promise<void> {
  const { tenantId, recordingId, summary, assignClient } = opts;
  try {
    const outcome = await applyMeetingDetailsFromSummary(admin, {
      tenantId,
      recordingId,
      summary,
      policy: { assignClient, renameMeeting: true },
      keys: { openRouterKey: await tenantSummaryKey(admin, tenantId) },
    });
    console.log("[meeting-summary] meeting details", recordingId, outcome);
  } catch (err) {
    console.error(
      "[meeting-summary] meeting details failed",
      recordingId,
      err instanceof Error ? err.message : err,
    );
  }
}
