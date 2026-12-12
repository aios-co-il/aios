import type { SendContext } from "../types.ts";
import { livingSeats, type ParliamentState } from "../logic.ts";
import {
  insertMessage,
  type serviceClient,
  setConversationStatus,
} from "../store.ts";
import { isCursorSpendLimitError } from "../cloud-errors.ts";

type Db = ReturnType<typeof serviceClient>;

/** Posts seats that failed to start; throws when none is left. */
export async function reportStartFailures(
  sb: Db,
  ctx: SendContext,
  parent: { id: string },
  nextState: ParliamentState,
): Promise<ReturnType<typeof livingSeats>> {
  const living = livingSeats(nextState);
  const failedNotes = Object.values(nextState.seats)
    .filter((s) => s.failed && s.error)
    .map((s) => `${s.provider}: ${s.error}`)
    .join(" · ");
  if (failedNotes) {
    await insertMessage(sb, {
      tenant_id: ctx.tenantId,
      conversation_id: ctx.conversationId,
      role: "system",
      speaker: "carmen",
      channel: "parliament",
      content: failedNotes,
      event_type: "progress",
      correlation_id: parent.id,
      metadata: { parliament_run_id: parent.id, seats_failed: true },
    });
  }
  if (!living.length) {
    const firstError =
      Object.values(nextState.seats)
        .map((s) => s.error)
        .find(Boolean) || "all seats failed to start";
    await setConversationStatus(sb, ctx.conversationId, "error");
    await sb
      .from("agent_runs")
      .update({ status: "failed", error_message: firstError })
      .eq("id", parent.id);
    throw new Error(
      isCursorSpendLimitError(firstError) ||
        firstError.includes("401") ||
        /api key|תקציב|מפתח/i.test(firstError)
        ? firstError
        : `Parliament could not start — ${firstError}`,
    );
  }

  return living;
}
