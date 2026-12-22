import { approvedCode } from "../carmen/approvals/spoken-code.ts";
import { isVoiceTranscriptionFailure } from "../wa-voice-resolve.ts";

/**
 * True when a private message is Carmen's to answer, whatever project it
 * names: a failed voice note ("[הודעת קול · …]") gets her resend prompt, and
 * "כן 0518", typed or spoken, answers her approval queue.
 */
export function staysWithCarmen(text: string): boolean {
  return isVoiceTranscriptionFailure(text) || approvedCode(text) !== null;
}
