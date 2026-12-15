export interface ChatViewStage {
  id: string;
  label: string;
  color: string;
  bgClass: string;
  borderColor: string;
  hexColor?: string;
}

export interface ChatViewStatus {
  status_key: string;
  label: string;
  color: string;
  sort_order: number;
}

export interface ChatViewTag {
  id: string;
  name: string;
  color: string;
}

// Leads come from the page's query with many optional columns.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ChatViewLead = any;

export interface LeadsChatViewProps {
  leads: Array<ChatViewLead>;
  pipelineStages: Array<ChatViewStage>;
  leadStatuses: Array<ChatViewStatus>;
  allTags: Array<ChatViewTag>;
  leadsTagsMap: Record<string, Array<string>>;
  onStatusChange: (leadId: string, newStatus: string) => void;
  onResponseStatusChange: (
    leadId: string,
    responseStatus: string | null,
  ) => void;
  onFollowUpDateUpdate?: (leadId: string, newDate: string | null) => void;
  isCompanyNameVisible: boolean;
  searchQuery: string;
  onSearchQueryChange?: (value: string) => void;
  initialLeadId?: string;
  /** `dialog` shows only the lead record, for the CRM table popup. */
  presentation?: "split" | "dialog";
  onLoadMore?: () => void;
  hasMore?: boolean;
  remainingCount?: number;
  isLoadingMore?: boolean;
  loadedCount?: number;
}
