// A Recall lifecycle event that is not an ingest trigger: it only moves the
// session's status (joining, waiting room, in meeting, failed).
import type { DbClient } from "../_shared/supabase-clients.ts";

/** The event, Recall's sub code and the status it maps to. */
export interface StatusEvent {
  event: string;
  subCode: string | null;
  newStatus: string;
}

/** Writes the status (and join time or fatal error) the event implies. */
export async function applyStatusEvent(
  admin: DbClient,
  session: { id: string; joined_at?: string | null },
  { event, subCode, newStatus }: StatusEvent,
): Promise<void> {
  const update: Record<string, unknown> = {
    status: event === "bot.fatal" ? "failed" : newStatus,
    status_detail: subCode,
    updated_at: new Date().toISOString(),
  };
  if (event === "bot.fatal") {
    update.error = subCode || "bot_fatal";
  }
  if (newStatus === "in_meeting" && !session.joined_at) {
    update.joined_at = new Date().toISOString();
  }
  await admin.from("meeting_bot_sessions").update(update).eq("id", session.id);
}
