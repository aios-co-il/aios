import type { EntityAssignmentSelection } from "@/components/shared/EntityAssignmentDialog";
import type { FeedRecording } from "./types";

/** "1:05 ש׳" from one hour up, "45 דק׳" below; nothing for no duration. */
export function formatDuration(minutes: number | null): string | null {
  if (!minutes) {
    return null;
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")} ש׳` : `${m} דק׳`;
}

/** The recording's assignment: its client, else its lead, its team, else its agency. */
export function currentAssignment(
  rec: FeedRecording,
): EntityAssignmentSelection {
  if (rec.client_id) {
    return { type: "client", ids: [rec.client_id] };
  }
  if (rec.lead_id) {
    return { type: "lead", ids: [rec.lead_id] };
  }
  if ((rec.campaigner_ids || []).length > 0) {
    return { type: "team", ids: rec.campaigner_ids || [] };
  }
  if (rec.agency_id) {
    return { type: "agency", ids: [rec.agency_id] };
  }
  return null;
}

/** True when the recording belongs to no one and sits in no folder. */
export function isUnassigned(rec: FeedRecording): boolean {
  return !currentAssignment(rec) && !rec.folder_id;
}

export function hasSummary(rec: FeedRecording): boolean {
  return !!(rec.summary_md || rec.summary_file_url);
}

function latest(dates: Array<string | null | undefined>): number {
  return Math.max(0, ...dates.map((date) => (date ? Date.parse(date) : 0)));
}

/** True when the meeting's last requested summary failed or never arrived. */
export function lastSummaryFailed(rec: FeedRecording): boolean {
  const rows = rec._group ?? [rec];
  return (
    latest(rows.map((row) => row.summary_failed_at)) >
    latest(rows.map((row) => row.summary_generated_at))
  );
}
