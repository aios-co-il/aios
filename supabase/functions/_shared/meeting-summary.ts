// Shared meeting-summary pipeline: RTL DOCX → storage + attachments →
// optional auto marketing brief; the summary itself is written in
// ./meeting-summary/generate.ts. Used by summarize-recording (manual, JWT) and
// ingest-extension-recording (automatic, after extension upload).
export type { SaveSummaryOptions } from "./meeting-summary/save-for-target.ts";
export { saveSummaryForTarget } from "./meeting-summary/save-for-target.ts";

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
