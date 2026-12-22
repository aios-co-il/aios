export interface RecordingRow {
  id: string;
  tenant_id: string;
  meeting_id?: string | null;
  source?: string | null;
  client_id: string | null;
  lead_id?: string | null;
  agency_id?: string | null;
  campaigner_ids?: Array<string> | null;
  summary_scope?: "auto" | "client" | "lead" | "campaigner" | "agency" | null;
  meeting_topic: string | null;
  topic_set_manually?: boolean;
  start_time: string | null;
  duration: number | null;
  host_email: string | null;
  transcription: string | null;
  calendar_event_id?: string | null;
}

export interface RunRecordingPipelineOpts {
  recording: RecordingRow;
  createdByUserId?: string | null;
  briefSource: string;
  skipTranscribe?: boolean;
}
