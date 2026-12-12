/** The recording fields the share dialog reads. */
export interface ShareableRecording {
  id: string;
  meeting_topic: string | null;
  start_time: string | null;
  client_id: string | null;
  summary_md: string | null;
  summary_file_url: string | null;
}
