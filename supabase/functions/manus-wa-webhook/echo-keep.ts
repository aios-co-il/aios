/**
 * The echo guard's exceptions: when a Manus event matches a recent outbound chat_messages row,
 * whether the event is still a person's message to this line and must be kept.
 */

/** The matched outbound row: its provider and the Green API webhook that stored it. */
export type MatchedOutbound = { provider: string; typed: string | null };

/**
 * Kept when the row came from a Green API phone: typed there by a person
 * (outgoingMessageReceived, e.g. David's "CTO …" to Carmen's line), or a Carmen kickoff.
 */
export function keepMirroredMessage(
  row: MatchedOutbound,
  messageText: string,
): boolean {
  return (
    row.provider === "green_api" &&
    (row.typed === "outgoingMessageReceived" ||
      /כרמן|carmen/i.test(messageText))
  );
}
