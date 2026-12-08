// A voice note that failed to transcribe ("[הודעת קול · …]") has no words to
// match Carmen's keyword against, so it used to drop as no_keyword and Carmen
// ignored the sender (aios#1672). In a private chat that passed scope she now
// asks for a resend. Groups stay silent, since nothing shows the note was
// addressed to her, and so do the operator's own outgoing notes, which may go
// to any contact.
import {
  isVoiceTranscriptionFailure,
  VOICE_RETRY_REPLY_HE,
} from "../wa-voice-resolve.ts";

type UnaddressedTurn = {
  tenantId: string;
  chatId: string;
  isIncoming: boolean;
  isGroup: boolean;
  messageText: string;
};

type UnaddressedResult =
  | { handled: false; reason: "no_keyword" }
  | { handled: true; outcome: "active" };

/**
 * Settles a turn without Carmen's keyword: asks for a resend when it is a
 * failed voice note in a private chat, otherwise skips it as no_keyword.
 */
export async function settleUnaddressedTurn(
  turn: UnaddressedTurn,
  send: (message: string) => Promise<boolean>,
): Promise<UnaddressedResult> {
  const failedVoice =
    turn.isIncoming &&
    !turn.isGroup &&
    isVoiceTranscriptionFailure(turn.messageText);
  if (!failedVoice) {
    return { handled: false, reason: "no_keyword" };
  }
  const sent = await send(VOICE_RETRY_REPLY_HE);
  console.log("[carmen] voice transcription failed — asked to resend", {
    tenantId: turn.tenantId,
    chatId: turn.chatId,
    sent,
  });
  return { handled: true, outcome: "active" };
}
