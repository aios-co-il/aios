/**
 * When a Claude project cannot take the owner's private WhatsApp message (its session was
 * replaced, or the claude-session worker is signed out), the message goes to Grok instead,
 * so David still gets an answer on the same chat. WA_GROK_FALLBACK=off turns it off.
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
};

/** True unless the kill switch is off. */
export function grokFallbackOn(
  env: Record<string, string | undefined> = Deno.env.toObject(),
): boolean {
  return (env.WA_GROK_FALLBACK ?? "").trim().toLowerCase() !== "off";
}

/**
 * Sends a message the project did not take to Grok. Returns the line for the chat, or null
 * when the hand-off went through or Grok could not take it either (the project's own failure
 * line then stands).
 */
export async function grokTakesOver(
  message: FallbackMessage,
  route: Pick<ProjectRoute, "label">,
  content: string,
  outcome: HandOffOutcome,
): Promise<string | null> {
  if (outcome.status !== "failed" || !grokFallbackOn()) {
    return null;
  }
  try {
    const routed = await sendWhatsAppDirect(
      { ...message, messageText: content },
      { provider: "grok", content },
    );
    if (!routed.handled) {
      return null;
    }
    console.warn(`[project-routes] ${route.label} unavailable; sent to Grok`);
    return grokLine(route.label, routed.ack);
  } catch (error) {
    console.error(
      "[project-routes] Grok fallback failed:",
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
}

/** What the chat is told: the project is away, and where the message went instead. */
export function grokLine(label: string, grokAck: string): string {
  return `⚠️ ${label} לא זמין כרגע, אז העברתי ל-Grok.\n${grokAck}`;
}
