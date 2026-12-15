/**
 * The message the meeting-summary project thread receives for one recording (aios#1769). The
 * transcript is too long for a session message, so the thread reads it with
 * claude_meeting_transcript and answers with claude_project_reply, which saves the summary on
 * the recording. Pure.
 */
import { MEETING_SUMMARY_SYSTEM_PROMPT } from "../meeting-summary-prompts.ts";
import { EXTRAS_MARKER } from "./claude-answer.ts";
import { SUMMARY_EXTRAS_SYSTEM_PROMPT } from "./extras.ts";

/** What the thread needs to find the transcript and answer. */
export type ClaudeSummaryPromptArgs = {
  requestId: string;
  targetName: string;
  recordingInfo: string;
  focusPrompt: string;
  supabaseProjectRef: string;
};

/** The prompt sent into the summary thread's session. */
export function buildClaudeSummaryPrompt(
  args: ClaudeSummaryPromptArgs,
): string {
  const project = args.supabaseProjectRef
    ? ` on Supabase project ${args.supabaseProjectRef}`
    : "";
  return [
    `סכם את הפגישה: ${args.targetName}`,
    ...(args.recordingInfo.trim() ? ["", args.recordingInfo.trim()] : []),
    ...(args.focusPrompt.trim()
      ? ["", `דגשים שהמשתמש ביקש: ${args.focusPrompt.trim()}`]
      : []),
    "",
    `--- AIOS · meeting summary · request_id: ${args.requestId} ---`,
    `1. Read the transcript${project}:`,
    `select public.claude_meeting_transcript('${args.requestId}'::uuid);`,
    "2. Write the summary by the summary rules below, in Hebrew Markdown.",
    `3. After it, on its own line, write ${EXTRAS_MARKER} and then one JSON object {"short": ..., "tasks": [{"title", "owner", "due_date", "due_text"}]} by the extras rules below.`,
    "4. Save both with one call. Use $summary$ quoting so quotes need no escaping:",
    `select public.claude_project_reply('${args.requestId}'::uuid, $summary$<the summary>\n${EXTRAS_MARKER}\n<the JSON>$summary$);`,
    "The reply is saved on the recording and the client, not sent to anyone. Send only the",
    "summary itself, with no greeting or notes. Answer within 30 minutes: after that AIOS",
    "writes the summary with its own model, and a later answer replaces it.",
    "",
    "--- Summary rules ---",
    MEETING_SUMMARY_SYSTEM_PROMPT,
    "",
    "--- Extras rules (the JSON after the marker) ---",
    SUMMARY_EXTRAS_SYSTEM_PROMPT,
  ].join("\n");
}
