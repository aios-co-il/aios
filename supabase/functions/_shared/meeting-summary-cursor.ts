// Meeting summaries go to the open Cursor Direct chat. The reply comes back
// through agent-channel-callback and is saved onto the recording.
export {
  dispatchMeetingSummaryToCursor,
  type SummaryDispatch,
} from "./meeting-summary/cursor-dispatch.ts";
export { persistMeetingSummaryReply } from "./meeting-summary/persist-reply.ts";
export {
  meetingSummaryJobFromMetadata,
  type MeetingSummaryJob,
  type MeetingSummaryTargetType,
} from "./meeting-summary-prompts.ts";
