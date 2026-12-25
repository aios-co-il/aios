/**
 * The backup of the owner's default project: when it cannot take a private WhatsApp message,
 * the message goes to Cursor with the owner's shared memory, and the answer comes back to the
 * chat under the project's own name. Carmen answers only when Cursor cannot take it either.
 * On unless DEFAULT_ROUTE_CURSOR_BACKUP=off.
 */
import { sendWhatsAppDirect } from "../agent-channel/whatsapp-direct.ts";
import type { DirectMessage } from "../agent-channel/whatsapp-direct-types.ts";
import { routeEngine } from "./engine.ts";
import type { ChatTarget } from "./focus.ts";
import type { HandOffOutcome } from "./hand-off.ts";

/** False only when DEFAULT_ROUTE_CURSOR_BACKUP is "off". */
export function cursorBackupOn(
  env: Record<string, string | undefined> = Deno.env.toObject(),
): boolean {
  return (env.DEFAULT_ROUTE_CURSOR_BACKUP ?? "").trim().toLowerCase() !== "off";
}

/**
 * Sends a message the default project failed to take to Cursor. Returns the line for the chat,
 * or null when there is nothing to back up or Cursor did not take it: a picture (Cursor gets
 * text only), or a route that already runs on Cursor, which just refused the same message.
 */
export async function cursorBacksUp(
  message: DirectMessage & { picture?: unknown },
  target: NonNullable<ChatTarget>,
  outcome: HandOffOutcome,
  send: typeof sendWhatsAppDirect = sendWhatsAppDirect,
): Promise<string | null> {
  const { route, content } = target;
  if (
    !target.byDefault ||
    outcome.status !== "failed" ||
    message.picture ||
    routeEngine(route) === "cursor" ||
    !cursorBackupOn()
  ) {
    return null;
  }

  try {
    const routed = await send(
      {
        tenantId: message.tenantId,
        integrationId: message.integrationId,
        connectionUserId: message.connectionUserId,
        senderPhone: message.senderPhone,
        messageText: content,
      },
      { provider: "cursor", content },
      {
        projectRoute: {
          id: route.id,
          label: `${route.label} (גיבוי)`,
          trigger_word: route.trigger_word,
        },
        // The memory is the route owner's: another person's line never carries it.
        sharedMemory: message.connectionUserId === route.owner_user_id,
      },
    );
    if (!routed.handled || !routed.accepted) {
      console.warn(
        `[project-routes] Cursor did not back up ${route.label}; Carmen answers`,
      );
      return null;
    }
    console.warn(`[project-routes] ${route.label} unavailable; sent to Cursor`);
    return `אין כרגע מענה מ-${route.label}. הגיבוי בקרסר קיבל את ההודעה, והתשובה תגיע לכאן.`;
  } catch (error) {
    console.error(
      "[project-routes] Cursor backup failed:",
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
}
