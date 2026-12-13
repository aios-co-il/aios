/** Meeting-summary job carried in a recording's metadata. */
export type MeetingSummaryTargetType =
  "client" | "lead" | "campaigner" | "agency";

export interface MeetingSummaryJob {
  recording_id: string;
  target_type: MeetingSummaryTargetType;
  target_id: string;
  target_name: string;
  tenant_id: string;
  created_by: string | null;
  client_id: string | null;
  brief_source: string;
  /** The recording was unrecognized, so its summary may assign a client (AIO-563). */
  assign_client_from_summary: boolean;
}

const SUMMARY_TARGET_TYPES = new Set<MeetingSummaryTargetType>([
  "client",
  "lead",
  "campaigner",
  "agency",
]);

export function meetingSummaryJobFromMetadata(
  metadata: unknown,
): MeetingSummaryJob | null {
  if (!metadata || typeof metadata !== "object") {
    return null;
  }
  const meta = metadata as Record<string, unknown>;
  if (meta.purpose !== "meeting_summary") {
    return null;
  }
  const targetType = String(meta.target_type || "");
  if (!SUMMARY_TARGET_TYPES.has(targetType as MeetingSummaryTargetType)) {
    return null;
  }
  const recordingId = String(meta.recording_id || "").trim();
  const targetId = String(meta.target_id || "").trim();
  const tenantId = String(meta.tenant_id || "").trim();
  const targetName = String(meta.target_name || "").trim();
  if (!recordingId || !targetId || !tenantId || !targetName) {
    return null;
  }
  return {
    recording_id: recordingId,
    target_type: targetType as MeetingSummaryTargetType,
    target_id: targetId,
    target_name: targetName,
    tenant_id: tenantId,
    created_by: meta.created_by ? String(meta.created_by) : null,
    client_id: meta.client_id ? String(meta.client_id) : null,
    brief_source: meta.brief_source
      ? String(meta.brief_source)
      : "zoom_meeting",
    assign_client_from_summary: meta.assign_client_from_summary === true,
  };
}
