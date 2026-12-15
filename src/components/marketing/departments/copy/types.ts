import type { BriefFile, CopyPayload } from "../../copyPayload";

export interface CopyItem {
  id: string;
  title: string | null;
  status: string;
  payload: CopyPayload | null;
  current_stage_id: string | null;
  target_channel: string | null;
  client_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClientRow {
  id: string;
  name: string;
  agency_id: string | null;
  website: string | null;
  attachments: Array<BriefFile> | null;
}

export interface AgencyRow {
  id: string;
  name: string;
}

export interface RecordingRow {
  id: string;
  meeting_topic: string | null;
  start_time: string | null;
  summary_md: string | null;
  transcription: string | null;
  notes: string | null;
  client_id: string | null;
}
