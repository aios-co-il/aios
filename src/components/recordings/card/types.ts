import type { EntityAssignmentSelection } from "@/components/shared/EntityAssignmentDialog";

export interface FeedRecording {
  id: string;
  meeting_topic: string | null;
  start_time: string | null;
  duration: number | null;
  source: string | null;
  recording_type: string | null;
  file_path: string | null;
  recording_url: string | null;
  thumbnail_path: string | null;
  folder_id: string | null;
  client_id: string | null;
  agency_id?: string | null;
  lead_id: string | null;
  summary_scope?: "auto" | "client" | "lead" | "campaigner" | "agency" | null;
  transcription: string | null;
  transcription_status: string | null;
  summary_md: string | null;
  summary_file_url: string | null;
  summary_generated_at?: string | null;
  summary_failed_at?: string | null;
  suggested_client_id: string | null;
  campaigner_ids: Array<string> | null;
  clients?: { name: string } | null;
  leads?: { contact_name: string | null; company_name: string | null } | null;
  agencies?: { name: string } | null;
  // deno-style loose grouping payload from the page
  _group?: Array<FeedRecording>;
}

export interface FolderOption {
  id: string;
  name: string;
  icon: string | null;
}

export type CardClient = {
  id: string;
  name: string;
  agency_id?: string | null;
};
export type CardCampaigner = {
  id: string;
  full_name: string;
  email?: string | null;
};
export type CardAgency = { id: string; name: string };

export interface RecordingCardProps {
  rec: FeedRecording;
  clients: Array<CardClient>;
  campaigners: Array<CardCampaigner>;
  agencies: Array<CardAgency>;
  folders: Array<FolderOption>;
  campaignerNames?: Array<string>;
  onOpenTranscript: (rec: FeedRecording) => void;
  onOpenSummary: (rec: FeedRecording) => void;
  onCreateSummary: (rec: FeedRecording) => void;
  onShare: (rec: FeedRecording) => void;
  onAssignTarget: (
    rec: FeedRecording,
    selection: EntityAssignmentSelection,
  ) => void | Promise<void>;
  onMoveToFolder: (rec: FeedRecording, folderId: string | null) => void;
  onRename: (rec: FeedRecording, name: string) => Promise<void>;
  onDelete: (rec: FeedRecording) => void;
  onAcceptSuggestion?: (rec: FeedRecording) => void;
  onRejectSuggestion?: (rec: FeedRecording) => void;
}
