import { buildDocx } from "./docx.ts";
import { summaryExtrasForRecording } from "./extras.ts";
import { nameMeetingFromSummary } from "./name-from-summary.ts";
import { summaryMdWithPlaybackForRecording } from "./playback-link.ts";

export interface SaveSummaryOptions {
  tenant_id: string;
  target_type: "client" | "lead" | "campaigner" | "agency";
  target_id: string;
  target_name: string;
  summary: string;
  recording_id?: string | null;
  created_by?: string | null;
  /**
   * The recording was unrecognized (automatic scope), so the summary may assign
   * its client. A person's choice of target, including agency, is never
   * reclassified (AIO-563).
   */
  assign_client_from_summary?: boolean;
  /** The model that wrote the summary, saved on the recording (aios#1769). */
  model?: string | null;
  /** Short version and tasks the writer already made; null skips them, unset derives them. */
  extras?: Awaited<ReturnType<typeof summaryExtrasForRecording>>;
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
  const summaryMd = recording_id
    ? await summaryMdWithPlaybackForRecording(
        admin,
        tenant_id,
        recording_id,
        summary,
      )
    : summary;
  const docxBytes = buildDocx(
    summaryMd,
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
    const extras =
      opts.extras !== undefined
        ? opts.extras
        : await summaryExtrasForRecording(
            admin,
            tenant_id,
            recording_id,
            summary,
          );
    const { error: recordingError } = await admin
      .from("zoom_recordings")
      // deno-lint-ignore no-explicit-any
      .update({
        summary_file_url: fileUrl,
        summary_md: summaryMd,
        summary_short: extras?.short ?? null,
        summary_tasks: extras?.tasks ?? null,
        summary_model: model ?? null,
        summary_generated_at: new Date().toISOString(),
      } as any)
      .eq("tenant_id", tenant_id)
      .eq("id", recording_id);
    if (recordingError) {
      const { error: removeError } = await admin.storage
        .from("recordings")
        .remove([fileName]);
      if (removeError) {
        console.error("[meeting-summary] DOCX cleanup failed", {
          fileName,
          error: removeError.message,
        });
      }
      throw new Error(
        `saving the summary on the recording failed: ${recordingError.message}`,
      );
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
