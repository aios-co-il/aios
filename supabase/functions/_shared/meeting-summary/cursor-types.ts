export type SummaryDispatch =
  | {
      ok: true;
      conversation_id: string;
      session_id: string;
      external_url: string | null;
      /** Who writes the summary; unset is Cursor. */
      writer?: "claude";
    }
  | {
      ok: false;
      /** thread_failed: the org's summary thread did not take it, and nothing else may write it. */
      reason:
        | "not_configured"
        | "no_route"
        | "no_user"
        | "busy"
        | "error"
        | "thread_failed";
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
  guessedCampaignerIds?: Array<string>;
};
