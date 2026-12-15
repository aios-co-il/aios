/**
 * When a Claude project cannot take the owner's private WhatsApp message (its session was
 * replaced, or the claude-session worker is signed out), the message goes to Grok instead,
 * so David still gets an answer on the same chat. A refused message is still parked, so the
 * project gets it once it is back. Off unless WA_GROK_FALLBACK=on.
 */
import { sendWhatsAppDirect } from "../agent-channel/whatsapp-direct.ts";
import type { HandOffOutcome } from "./hand-off.ts";
import type { ProjectRoute } from "./route.ts";

/** The message, as the private route has it. */
type FallbackMessage = {
  tenantId: string;
  integrationId: string;
  connectionUserId: string | null;
  senderPhone: string;
  /** The message came with a picture, which Grok does not get. */
  hasPicture?: boolean;
};

/** True only when WA_GROK_FALLBACK is "on". */
export function grokFallbackOn(
  env: Record<string, string | undefined> = Deno.env.toObject(),
): boolean {
  return (env.WA_GROK_FALLBACK ?? "").trim().toLowerCase() === "on";
}

/** A hand-off the project did not take now: failed, or parked for later. */
function notTaken(outcome: HandOffOutcome): boolean {
  return outcome.status === "failed" || outcome.status === "parked";
}

/**
 * Sends a message the project did not take to Grok. Returns the line for the chat (the
 * project's own line first), or null when the hand-off went through or Grok could not take it
 * either (the project's own line then stands alone).
 */
export async function grokTakesOver(
  message: FallbackMessage,
  route: Pick<ProjectRoute, "label">,
  content: string,
  outcome: HandOffOutcome,
): Promise<string | null> {
  if (!notTaken(outcome) || !grokFallbackOn()) {
    return null;
  }
  try {
    const { hasPicture, ...direct } = message;
    const routed = await sendWhatsAppDirect(
      { ...direct, messageText: content },
      { provider: "grok", content },
    );
    if (!routed.handled || !routed.accepted) {
      return null;
    }
    console.warn(`[project-routes] ${route.label} unavailable; sent to Grok`);
    return grokLine(outcome.reply, routed.ack, hasPicture === true);
  } catch (error) {
    console.error(
      "[project-routes] Grok fallback failed:",
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
}

/** What the chat is told: the project's own line, then that Grok has the message too. */
export function grokLine(
  projectLine: string,
  grokAck: string,
  pictureLeftOut = false,
): string {
  const picture = pictureLeftOut ? "\nהתמונה לא הועברה ל-Grok, רק הטקסט." : "";
  return `${projectLine}\n↪️ העברתי גם ל-Grok.\n${grokAck}${picture}`;
}
