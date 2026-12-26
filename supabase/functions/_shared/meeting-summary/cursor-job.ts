import {
  type MeetingSummaryJob,
  type MeetingSummaryTargetType,
} from "../meeting-summary-prompts.ts";
import { guessedCampaignersField } from "./job.ts";

/** Metadata Cursor saves with the summary callback. */
export function buildMeetingSummaryJob(args: {
  recordingId: string;
  targetType: MeetingSummaryTargetType;
  targetId: string;
  targetName: string;
  tenantId: string;
  createdBy: string;
  clientId?: string | null;
  briefSource?: string;
  assignClientFromSummary?: boolean;
  guessedCampaignerIds?: Array<string>;
}): MeetingSummaryJob {
  return {
    recording_id: args.recordingId,
    target_type: args.targetType,
    target_id: args.targetId,
    target_name: args.targetName,
    tenant_id: args.tenantId,
    created_by: args.createdBy,
    client_id:
      args.clientId ?? (args.targetType === "client" ? args.targetId : null),
    brief_source: args.briefSource || "zoom_meeting",
    assign_client_from_summary: !!args.assignClientFromSummary,
    ...guessedCampaignersField(args.guessedCampaignerIds),
  };
}
