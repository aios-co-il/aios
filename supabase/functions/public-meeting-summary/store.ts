// Database side of the public meeting summary page; every query is keyed by the share's tenant.
import type { DbClient } from "../_shared/supabase-clients.ts";
import { stripSummaryPlaybackMarkdown } from "../_shared/meeting-summary/playback-strip.ts";
import type { SharedMeetingTask } from "../_shared/meeting-summary/share-types.ts";
import type { ShareSource, ShareTarget } from "./handler.ts";

const TASK_COLUMNS = "id, title, owner, due_date, due_text, source, done_at";

type TaskRow = Omit<SharedMeetingTask, "done" | "source"> & {
  source: string;
  done_at: string | null;
};

function toTask(row: TaskRow): SharedMeetingTask {
  const { done_at, source, ...rest } = row;
  const known = source === "link" || source === "app" ? source : "summary";
  return { ...rest, source: known, done: done_at !== null };
}

async function recordingRow(db: DbClient, share: ShareTarget) {
  const { data, error } = await db
    .from("zoom_recordings")
    .select(
      "meeting_topic, start_time, client_id, summary_short, summary_md, transcription",
    )
    .eq("tenant_id", share.tenantId)
    .eq("id", share.recordingId)
    .single();
  if (error) {
    throw new Error(`recording read failed: ${error.message}`);
  }
  return data;
}

/** Reads and writes through the service role, scoped to the share's tenant and recording. */
export function databaseShareSource(db: DbClient): ShareSource {
  return {
    async findShare(token) {
      // tenant-scope: the token is the credential; the row it opens supplies the tenant.
      const { data, error } = await db
        .from("meeting_summary_shares")
        .select("tenant_id, recording_id, include_transcript")
        .eq("share_token", token)
        .eq("is_active", true)
        .maybeSingle();
      if (error) {
        throw new Error(`share read failed: ${error.message}`);
      }
      return data
        ? {
            tenantId: data.tenant_id,
            recordingId: data.recording_id,
            includeTranscript: data.include_transcript === true,
          }
        : null;
    },

    async summary(share) {
      const { client_id, transcription, ...rest } = await recordingRow(
        db,
        share,
      );
      const transcript = share.includeTranscript ? transcription : null;
      const recording = {
        ...rest,
        summary_md: rest.summary_md
          ? stripSummaryPlaybackMarkdown(rest.summary_md)
          : rest.summary_md,
        summary_short: rest.summary_short
          ? stripSummaryPlaybackMarkdown(rest.summary_short)
          : rest.summary_short,
        transcript,
      };
      if (!client_id) {
        return { ...recording, client_name: null };
      }

      const { data, error } = await db
        .from("clients")
        .select("name")
        .eq("tenant_id", share.tenantId)
        .eq("id", client_id)
        .maybeSingle();
      if (error) {
        console.error("public-meeting-summary: client read failed", error);
      }
      return { ...recording, client_name: data?.name ?? null };
    },

    async tasks(share) {
      const { data, error } = await db
        .from("meeting_summary_tasks")
        .select(TASK_COLUMNS)
        .eq("tenant_id", share.tenantId)
        .eq("recording_id", share.recordingId)
        .order("created_at");
      if (error) {
        throw new Error(`tasks read failed: ${error.message}`);
      }
      return (data ?? []).map(toTask);
    },

    async addTask(share, task) {
      const { client_id } = await recordingRow(db, share);
      const row = {
        tenant_id: share.tenantId,
        recording_id: share.recordingId,
        client_id,
        title: task.title,
        owner: task.owner,
        due_date: task.due_date,
        source: "link",
      };
      const { error } = await db.from("meeting_summary_tasks").upsert(row, {
        onConflict: "tenant_id,recording_id,title",
        ignoreDuplicates: true,
      });
      if (error?.message.startsWith("meeting_tasks_")) {
        console.warn("public-meeting-summary: task refused", error.message);
        return "limited";
      }
      if (error) {
        throw new Error(`task insert failed: ${error.message}`);
      }
      return "added";
    },

    async setDone(share, taskId, done) {
      const { data, error } = await db
        .from("meeting_summary_tasks")
        .update({
          done_at: done ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        })
        .eq("tenant_id", share.tenantId)
        .eq("recording_id", share.recordingId)
        .eq("id", taskId)
        .select("id");
      if (error) {
        throw new Error(`task update failed: ${error.message}`);
      }
      return (data ?? []).length > 0;
    },
  };
}
