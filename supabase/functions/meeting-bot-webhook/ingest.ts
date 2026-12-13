// The post-meeting ingest a bot.done, transcript.done or recording.done
// delivery starts: one delivery claims the session, the others skip, and the
// claimed run finalizes it in the background.
import type {} from "../_shared/edge-runtime.d.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  finalizeMeetingBotSession,
  type MeetingBotSession,
} from "../_shared/meeting-bot-finalize.ts";
import {
  claimSessionIngest,
  type ClaimableSession,
  INGEST_ERROR,
  isIngesting,
} from "../_shared/meeting-bot/ingest-claim.ts";

/** The session row the ingest claims and finalizes. */
export type IngestSession = MeetingBotSession &
  ClaimableSession & { status: string };

/** The webhook's answer to an ingest delivery. */
type IngestAnswer = { received: true; skipped?: string };

/**
 * Claims the session's ingest and runs the finalize, kept alive past the
 * response under the edge runtime and awaited elsewhere.
 */
export async function ingestSession(
  admin: DbClient,
  session: IngestSession,
  event: string,
): Promise<IngestAnswer> {
  if (session.status === "done") {
    return { received: true, skipped: "already done" };
  }
  // bot.done, recording.done and transcript.done arrive together. One of them
  // owns the ingest; the others must not each open a summary agent.
  if (session.status === "processing" && isIngesting(session)) {
    return { received: true, skipped: "already ingesting" };
  }

  // A failed claim is logged and left to meeting-bot-reconcile.
  const claimed = await claimSessionIngest(admin, session).catch((claimErr) => {
    console.error("[meeting-bot-webhook]", claimErr);
    return false;
  });
  if (!claimed) {
    return { received: true, skipped: "already claimed" };
  }

  const background = finalizeInBackground(admin, session, event);
  if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) {
    EdgeRuntime.waitUntil(background);
  } else {
    await background;
  }
  return { received: true };
}

/** Marks the session processing and finalizes it; a throw stays retryable. */
async function finalizeInBackground(
  admin: DbClient,
  session: IngestSession,
  event: string,
): Promise<void> {
  try {
    await admin
      .from("meeting_bot_sessions")
      .update({
        status: "processing",
        ended_at: session.ended_at ?? new Date().toISOString(),
      })
      .eq("id", session.id);

    const result = await finalizeMeetingBotSession(admin, session);
    console.log(
      `[meeting-bot-webhook] ${event} → ${result.outcome}: ${result.detail}`,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[meeting-bot-webhook] processing error:", msg);
    // Leave it recoverable — meeting-bot-reconcile retries `processing` rows.
    await admin
      .from("meeting_bot_sessions")
      .update({
        status: "processing",
        status_detail: INGEST_ERROR,
        error: msg,
        updated_at: new Date().toISOString(),
      })
      .eq("id", session.id);
  }
}
