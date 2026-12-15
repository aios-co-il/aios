import {
  type BriefFile,
  type CopyPayload,
  copyClientContext,
  filesFromAttachments,
  readCopyPayload,
} from "../../copyPayload";
import type { ClientRow, CopyItem, RecordingRow } from "./types";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { findCopyStage } from "./copyStage";
import { sanitizeFileName } from "./copyText";
import { supabase } from "@/integrations/supabase/client";

/** Updates one copy work item of the tenant, throwing on failure. */
export async function updateCopyItem(
  item: CopyItem,
  tenantId: string,
  values: TablesUpdate<"marketing_work_items">,
): Promise<void> {
  const { error } = await supabase
    .from("marketing_work_items")
    .update(values)
    .eq("id", item.id)
    .eq("tenant_id", tenantId);
  if (error) {
    throw error;
  }
}

/** Assigns the item to a client (or none) and copies the client's website and files into its payload. */
export async function applyClientContext(params: {
  item: CopyItem;
  tenantId: string;
  clients: Array<ClientRow>;
  nextClientId: string | null;
  extra: CopyPayload;
  onClientChange: (id: string | null) => void;
}): Promise<void> {
  const { item, tenantId, clients, nextClientId, extra } = params;
  let pipelineId: string | null = null;
  let stageId: string | null = null;
  let website: string | null = null;
  let files: Array<BriefFile> = [];
  if (nextClientId) {
    ({ pipelineId, stageId } = await findCopyStage(nextClientId, tenantId));
    const client = clients.find((row) => row.id === nextClientId);
    website = client?.website ?? null;
    files = filesFromAttachments(client?.attachments);
    params.onClientChange(nextClientId);
  }
  const nextPayload = {
    ...(item.payload ?? {}),
    ...extra,
    department: "copy",
    ...copyClientContext(website, files),
  };
  const keepExistingStage =
    !!nextClientId &&
    nextClientId === item.client_id &&
    !!item.current_stage_id;
  await updateCopyItem(item, tenantId, {
    client_id: nextClientId,
    pipeline_id: pipelineId,
    current_stage_id: nextClientId
      ? keepExistingStage
        ? item.current_stage_id
        : stageId
      : null,
    payload: readCopyPayload(nextPayload),
  });
}

/** Uploads files to entity-attachments and adds them to the item's brief files. */
export async function uploadBriefFiles(
  item: CopyItem,
  tenantId: string,
  files: FileList,
): Promise<void> {
  const uploaded: Array<BriefFile> = [];
  for (const file of Array.from(files)) {
    const path = `${tenantId}/copy/${item.id}/${Date.now()}_${sanitizeFileName(file.name)}`;
    const { error } = await supabase.storage
      .from("entity-attachments")
      .upload(path, file);
    if (error) {
      throw error;
    }
    uploaded.push({ name: file.name, path, size: file.size, type: file.type });
  }
  const briefFiles = filesFromAttachments(item.payload?.brief_files);
  await updateCopyItem(item, tenantId, {
    payload: {
      ...(item.payload ?? {}),
      brief_files: [...briefFiles, ...uploaded],
      department: "copy",
    },
  });
}

/** The recording's summary, transcript or notes, cut to 8,000 characters. */
export function recordingExcerpt(recording: RecordingRow): string {
  return (
    recording.summary_md ||
    recording.transcription ||
    recording.notes ||
    ""
  ).slice(0, 8000);
}

/** Saves the recording on the item and returns the brief to show (the current one, or the excerpt's start). */
export async function attachRecordingToBrief(
  item: CopyItem,
  tenantId: string,
  recording: RecordingRow,
  brief: string,
): Promise<string> {
  const excerpt = recordingExcerpt(recording);
  const nextBrief = brief || excerpt.slice(0, 1200);
  await updateCopyItem(item, tenantId, {
    payload: {
      ...(item.payload ?? {}),
      department: "copy",
      recording_id: recording.id,
      recording_title: recording.meeting_topic ?? "פגישה",
      recording_excerpt: excerpt,
      brief_text: nextBrief,
    },
  });
  return nextBrief;
}
