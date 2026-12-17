export type SummaryDispatch =
  | {
      ok: true;
      conversation_id: string;
      session_id: string;
      external_url: string | null;
    }
  | {
      ok: false;
      reason: "not_configured" | "no_route" | "no_user" | "busy" | "error";
      detail?: string;
    };

export type CursorSummaryArgs = {
  tenantId: string;
  userId?: string | null;
  recordingId: string;
  transcript: string;
  recordingInfo: string;
  focusPrompt?: string;
  targetType: import("../meeting-summary-prompts.ts").MeetingSummaryTargetType;
  targetId: string;
  targetName: string;
  clientId?: string | null;
  briefSource?: string;
  createdBy?: string | null;
  manual?: boolean;
  assignClientFromSummary?: boolean;
};
