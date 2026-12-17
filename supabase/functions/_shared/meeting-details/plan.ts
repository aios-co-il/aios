// What to write after reading a meeting summary (AIO-563): the name unless a
// person typed one, the client only on a recording nobody has assigned.

import {
  deriveTopicFromSummaryTitle,
  formatCanonicalMeetingTitle,
} from "./canonical-title.ts";

const MAX_TITLE_CHARS = 80;

export interface MeetingDetails {
  title: string | null;
  clientId: string | null;
}

export interface ClientOption {
  id: string;
  name: string;
  agency_id: string | null;
}

/** What the caller lets a summary change on the meeting. */
export interface MeetingDetailsPolicy {
  /** False keeps the recording's assignment and only names the meeting. */
  assignClient: boolean;
  /** False keeps the current name, for names that predate topic_set_manually. */
  renameMeeting: boolean;
}

export interface RecordingAssignment {
  meeting_topic: string | null;
  topic_set_manually: boolean;
  start_time: string | null;
  client_id: string | null;
  lead_id: string | null;
  campaigner_ids: Array<string> | null;
  summary_scope: string | null;
}

/**
 * What to write for these details: the name unless a person typed one or the
 * caller keeps it (`renameMeeting`), and the client only when the caller says
 * the recording was unrecognized (`assignClient`) and it has no client, lead or
 * team-member assignment. An agency scope a person chose is never reclassified
 * as a client meeting.
 */
export function planMeetingDetailsUpdate(
  recording: RecordingAssignment,
  details: MeetingDetails,
  clients: Array<ClientOption>,
  { assignClient, renameMeeting }: MeetingDetailsPolicy,
): {
  topic: string | null;
  client: {
    client_id: string;
    agency_id: string | null;
    summary_scope: "client";
    suggested_client_id: null;
  } | null;
} {
  const summaryTitle = details.title?.trim() || null;
  const client = clients.find((c) => c.id === details.clientId) ?? null;
  const unassigned =
    assignClient &&
    !recording.client_id &&
    !recording.lead_id &&
    !recording.campaigner_ids?.length &&
    recording.summary_scope !== "campaigner" &&
    recording.summary_scope !== "lead";
  const resolvedClientId =
    client && unassigned ? client.id : recording.client_id || details.clientId;
  const resolvedClientName =
    clients.find((c) => c.id === resolvedClientId)?.name ?? null;
  const formattedTitle =
    summaryTitle && resolvedClientName
      ? formatCanonicalMeetingTitle({
          clientName: resolvedClientName,
          topic: deriveTopicFromSummaryTitle(summaryTitle, resolvedClientName),
          meetingStartIso: recording.start_time,
        })
      : summaryTitle;
  const topic =
    formattedTitle &&
    renameMeeting &&
    !recording.topic_set_manually &&
    formattedTitle !== recording.meeting_topic
      ? formattedTitle.slice(0, MAX_TITLE_CHARS)
      : null;
  return {
    topic,
    client:
      client && unassigned
        ? {
            client_id: client.id,
            agency_id: client.agency_id,
            summary_scope: "client",
            suggested_client_id: null,
          }
        : null,
  };
}

/** Validates the model's JSON: a short name, and a client id from the list only. */
export function parseMeetingDetails(
  raw: unknown,
  clients: Array<ClientOption>,
): MeetingDetails {
  if (!raw || typeof raw !== "object") {
    return { title: null, clientId: null };
  }
  const record = raw as Record<string, unknown>;
  const title =
    typeof record.title === "string" && record.title.trim()
      ? record.title.trim().slice(0, MAX_TITLE_CHARS)
      : null;
  const clientId =
    typeof record.client_id === "string" &&
    clients.some((c) => c.id === record.client_id)
      ? record.client_id
      : null;
  return { title, clientId };
}
