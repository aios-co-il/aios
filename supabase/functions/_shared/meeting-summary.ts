// Shared meeting-summary pipeline: RTL DOCX → storage + attachments →
// optional auto marketing brief; the summary itself is written in
// ./meeting-summary/generate.ts. Used by summarize-recording (manual, JWT) and
// ingest-extension-recording (automatic, after extension upload).
import { buildDocx } from "./meeting-summary/docx.ts";
import { tenantSummaryKey } from "./meeting-summary-openrouter.ts";
import { applyMeetingDetailsFromSummary } from "./meeting-details/apply.ts";
import { summaryExtrasForRecording } from "./meeting-summary/extras.ts";

// ─── Save summary: DOCX → storage → attachments → summary_file_url ───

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

  // Get signed URL (bucket is private)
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

  // Persist the summary on the recording first — the raw Markdown is what
  // the UI renders in-app; the DOCX is for download/sharing. A failure here
  // stops before the target gets an attachment.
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
        summary_md: summary,
        summary_short: extras?.short ?? null,
        summary_tasks: extras?.tasks ?? null,
        summary_model: model ?? null,
        summary_generated_at: new Date().toISOString(),
      } as any)
      .eq("tenant_id", tenant_id)
      .eq("id", recording_id);
    if (recordingError) {
      // Nothing points at the DOCX yet; remove it so a retry leaves no orphan.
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

  // Clients and leads have an attachments collection. Campaigners/agencies do
  // not; their association lives on zoom_recordings and the DOCX remains in
  // the tenant-scoped summaries folder.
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

// ─── Auto-detect marketing needs and create a brief work item ───

export interface MarketingBriefOptions {
  summary: string;
  tenant_id: string;
  client_id: string;
  recording_id?: string | null;
  fileUrl: string;
  source: string; // e.g. 'zoom_meeting' | 'chrome_extension'
}

export async function maybeCreateMarketingBrief(
  // deno-lint-ignore no-explicit-any
  admin: any,
  openaiKey: string,
  opts: MarketingBriefOptions,
): Promise<{ created: boolean; workItemId: string | null }> {
  const { summary, tenant_id, client_id, recording_id, fileUrl, source } = opts;
  try {
    const briefDetectRes = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openaiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: `אתה מנתח פגישות שיווקיות. קרא את סיכום הפגישה וזהה אם יש צרכי שיווק (קמפיינים, תוכן, SEO, סושיאל, קופי, גרפיקה, מודעות). אם יש — החזר JSON בפורמט: {"has_marketing_needs": true, "brief_title": "כותרת", "brief_content": "תיאור צרכים", "tracks": ["campaigns","social_organic","seo_geo"]}. אם אין — {"has_marketing_needs": false}.`,
            },
            { role: "user", content: `סיכום הפגישה:\n${summary}` },
          ],
        }),
      },
    );
    if (briefDetectRes.ok) {
      const briefData = await briefDetectRes.json();
      const briefJson = JSON.parse(
        briefData.choices?.[0]?.message?.content ?? "{}",
      );
      if (briefJson.has_marketing_needs && briefJson.brief_title) {
        const validTracks = new Set(["campaigns", "social_organic", "seo_geo"]);
        const detectedTracks = Array.from(
          new Set(
            (Array.isArray(briefJson.tracks) ? briefJson.tracks : ["campaigns"])
              .map((track: unknown) => String(track))
              .filter((track: string) => validTracks.has(track)),
          ),
        ) as Array<string>;
        const tracks =
          detectedTracks.length > 0 ? detectedTracks : ["campaigns"];
        let firstWorkItemId: string | null = null;

        for (const track of tracks) {
          // A summarizer retry must not create the same brief twice.
          if (recording_id) {
            const { data: existing } = await admin
              .from("marketing_work_items")
              .select("id")
              .eq("tenant_id", tenant_id)
              .eq("client_id", client_id)
              .contains("payload", {
                source_recording_id: recording_id,
                source_track: track,
              })
              .maybeSingle();
            if (existing?.id) {
              firstWorkItemId ??= existing.id;
              continue;
            }
          }

          // A client can have duplicate pipelines: the oldest one, as the department screens use.
          const { data: pipelines } = await admin
            .from("marketing_pipelines")
            .select("id")
            .eq("client_id", client_id)
            .eq("tenant_id", tenant_id)
            .eq("track", track)
            .order("created_at", { ascending: true })
            .order("id", { ascending: true })
            .limit(1);
          const pipeline = pipelines?.[0];
          if (!pipeline) {
            console.warn(
              `[MARKETING] No ${track} pipeline for client ${client_id}`,
            );
            continue;
          }

          const { data: briefStage } = await admin
            .from("marketing_pipeline_stages")
            .select("id")
            .eq("pipeline_id", pipeline.id)
            .eq("stage_type", "strategy")
            .maybeSingle();
          if (!briefStage) {
            continue;
          }

          const { data: workItem } = await admin
            .from("marketing_work_items")
            .insert({
              pipeline_id: pipeline.id,
              tenant_id,
              client_id,
              current_stage_id: briefStage.id,
              title: briefJson.brief_title,
              status: "draft",
              payload: {
                brief_text: briefJson.brief_content ?? "",
                source,
                source_recording_id: recording_id ?? null,
                source_summary_url: fileUrl,
                source_track: track,
                tracks,
                meeting_date: new Date().toISOString(),
              },
            })
            .select("id")
            .single();

          if (workItem?.id) {
            firstWorkItemId ??= workItem.id;
            console.log(
              `[MARKETING] Auto-brief created for ${track}: ${workItem.id}`,
            );
          }
        }

        if (firstWorkItemId) {
          return { created: true, workItemId: firstWorkItemId };
        }
      }
    }
  } catch (briefErr) {
    console.error("[MARKETING] Auto-brief failed (non-fatal):", briefErr);
  }
  return { created: false, workItemId: null };
}

/**
 * Names the meeting from the saved summary, and assigns its client only when
 * `assignClient` says the recording was unrecognized. A failure is logged and
 * never fails the summary, which is already saved.
 */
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
