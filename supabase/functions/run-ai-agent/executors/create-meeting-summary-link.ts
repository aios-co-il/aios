import type { ToolExecutionContext } from "../tool-context.ts";
import { asUuidOrNull } from "../../_shared/uuid.ts";
import { reportShareUrl } from "../../_shared/report-share-url.ts";

type SummaryLinkArgs = {
  recording_id?: string;
  client_id?: string;
  search?: string;
};

const MAX_MEETINGS = 10;

/**
 * The public link of a meeting's summary, with a WhatsApp draft around it. With recording_id it
 * returns the meeting's link, creating it when there is none; one that was turned off stays off. Without one it lists the latest
 * summarized meetings to choose from. Nothing is sent: the caller shows the draft and sends it
 * after a yes. The link never opens the transcript unless a person chose that in the app.
 */
export async function executeCreateMeetingSummaryLink(
  args: SummaryLinkArgs,
  context: ToolExecutionContext,
) {
  // Only the MCP tools reach it, so a member's chat never opens a link to a meeting outside
  // their clients.
  if (context.surface !== "agent_direct") {
    return {
      success: false,
      error: "קישור לסיכום פגישה אפשרי רק מכלי ה-MCP או מכפתור השיתוף במערכת",
    };
  }
  if (!args.recording_id) {
    return await listSummarizedMeetings(args, context);
  }
  const recordingId = asUuidOrNull(args.recording_id);
  if (!recordingId) {
    return { success: false, error: "recording_id לא תקין" };
  }
  return await openLink(recordingId, context);
}

/** The tenant's latest meetings that have a summary, one row per meeting. */
async function listSummarizedMeetings(
  args: SummaryLinkArgs,
  { supabase, tenantId }: ToolExecutionContext,
) {
  const clientId = args.client_id ? asUuidOrNull(args.client_id) : null;
  if (args.client_id && !clientId) {
    return { success: false, error: "client_id לא תקין" };
  }
  let query = supabase
    .from("zoom_recordings")
    .select("id, meeting_id, meeting_topic, start_time, client_id")
    .eq("tenant_id", tenantId)
    .not("summary_md", "is", null);
  if (clientId) {
    query = query.eq("client_id", clientId);
  }
  if (args.search?.trim()) {
    query = query.ilike("meeting_topic", `%${args.search.trim()}%`);
  }
  // A Zoom meeting has a row per file, so more rows are read than shown.
  const { data, error } = await query
    .order("start_time", { ascending: false, nullsFirst: false })
    .limit(MAX_MEETINGS * 4);
  if (error) {
    throw error;
  }
  const seen = new Set<string>();
  const meetings = data.filter((row) => {
    const key = row.meeting_id || row.id;
    return !seen.has(key) && seen.add(key);
  });
  return {
    success: true,
    meetings: meetings.slice(0, MAX_MEETINGS).map((row) => ({
      recording_id: row.id,
      topic: row.meeting_topic,
      start_time: row.start_time,
      client_id: row.client_id,
    })),
    message: "בוחרים פגישה וקוראים שוב עם recording_id שלה.",
  };
}

/** Turns the meeting's share link on and wraps it in a draft. */
async function openLink(
  recordingId: string,
  { supabase, tenantId }: ToolExecutionContext,
) {
  const { data: recording, error } = await supabase
    .from("zoom_recordings")
    .select("id, meeting_topic, start_time, client_id, summary_md")
    .eq("tenant_id", tenantId)
    .eq("id", recordingId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!recording?.summary_md) {
    return { success: false, error: "לא נמצאה פגישה עם סיכום בארגון הזה" };
  }

  const share = await shareOf(recordingId, { supabase, tenantId });
  if (!share.is_active) {
    // Turning it on again would reopen the page for everyone who has the old link.
    return {
      success: false,
      error:
        "הקישור לפגישה הזו כובה. אפשר להדליק אותו מחדש רק מכפתור השיתוף במערכת",
    };
  }

  const link = reportShareUrl("summary", share.share_token);
  const date = recording.start_time
    ? new Date(recording.start_time).toLocaleDateString("he-IL", {
        timeZone: "Asia/Jerusalem",
      })
    : "";
  return {
    success: true,
    link,
    client_id: recording.client_id,
    includes_transcript: share.include_transcript,
    draft: [
      `*סיכום פגישה: ${recording.meeting_topic || "פגישה"}*`,
      ...(date ? [`📅 ${date}`] : []),
      "",
      `🔗 לסיכום ולמשימות: ${link}`,
    ].join("\n"),
    message: "שום דבר לא נשלח. מראים את הטיוטה, ושולחים רק אחרי כן.",
  };
}

/** The meeting's share row: the existing one as it is, else a new one without the transcript. */
async function shareOf(
  recordingId: string,
  { supabase, tenantId }: Pick<ToolExecutionContext, "supabase" | "tenantId">,
) {
  const columns = "share_token, is_active, include_transcript";
  const { data: existing, error } = await supabase
    .from("meeting_summary_shares")
    .select(columns)
    .eq("tenant_id", tenantId)
    .eq("recording_id", recordingId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (existing) {
    return existing;
  }
  const { data: created, error: createError } = await supabase
    .from("meeting_summary_shares")
    .insert({ tenant_id: tenantId, recording_id: recordingId })
    .select(columns)
    .single();
  if (createError) {
    throw createError;
  }
  return created;
}
