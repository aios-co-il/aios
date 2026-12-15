// Recording updates after a summary is saved (AIO-581).
import type { serviceClient } from "../_shared/supabase-clients.ts";
import type { SummaryTargetType, WriteSummaryInput } from "./write-summary.ts";

type Admin = ReturnType<typeof serviceClient>;

/** The recording's assignment for the summary target. */
export function assignmentFor(
  targetType: SummaryTargetType,
  targetId: string,
  targetAgencyId: string | null,
) {
  switch (targetType) {
    case "client":
      return {
        client_id: targetId,
        lead_id: null,
        agency_id: null,
        campaigner_ids: [],
        summary_scope: "client",
      };
    case "lead":
      return {
        client_id: null,
        lead_id: targetId,
        agency_id: null,
        campaigner_ids: [],
        summary_scope: "lead",
      };
    case "campaigner":
      return {
        client_id: null,
        lead_id: null,
        agency_id: targetAgencyId,
        campaigner_ids: [targetId],
        summary_scope: "campaigner",
      };
    default:
      return {
        client_id: null,
        lead_id: null,
        agency_id: targetId,
        campaigner_ids: [],
        summary_scope: "agency",
      };
  }
}

/** Assigns the summarized recording to the target; throws when the update fails. */
export async function assignRecording(
  admin: Admin,
  input: WriteSummaryInput,
): Promise<void> {
  const { error } = await admin
    .from("zoom_recordings")
    .update(
      assignmentFor(input.targetType, input.targetId, input.targetAgencyId),
    )
    .eq("tenant_id", input.tenantId)
    .eq("id", input.recordingId ?? "");
  if (error) {
    throw new Error(`assigning the recording failed: ${error.message}`);
  }
}
