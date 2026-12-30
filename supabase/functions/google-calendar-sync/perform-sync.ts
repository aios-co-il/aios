/** One sync of a user's Google calendar into their linked tasks. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import {
  type CalendarToken,
  refreshAccessTokenIfNeeded,
} from "../_shared/calendar-token.ts";
import { listChangedEvents } from "./event-pages.ts";
import { applyEventsToTasks } from "./task-updates.ts";

/** What a sync did, or why it did not run. */
export type SyncResult =
  | { ok: true; updated: number; completed: number; events: number }
  | { ok: false; reason: string; status?: number };

/**
 * Reads the user's token, lists the changed events, applies them to tasks
 * and saves the next sync token.
 */
export async function performSync(
  serviceClient: SupabaseClient,
  userId: string,
): Promise<SyncResult> {
  const { data: token, error: tokenError } = await serviceClient
    .from("calendar_tokens")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle<CalendarToken>();
  if (tokenError || !token) {
    return { ok: false, reason: "no_token" };
  }
  const { accessToken, needsReconnect } = await refreshAccessTokenIfNeeded(
    serviceClient,
    token,
  );
  if (needsReconnect) {
    return { ok: false, reason: "needs_reconnect" };
  }
  const changes = await listChangedEvents(
    serviceClient,
    userId,
    accessToken,
    token.next_sync_token || null,
  );
  if (!changes.ok) {
    return { ok: false, reason: "google_error", status: changes.status };
  }
  const { updated, completed } = await applyEventsToTasks(
    serviceClient,
    userId,
    changes.events,
  );
  await serviceClient
    .from("calendar_tokens")
    .update({
      next_sync_token: changes.nextSyncToken ?? token.next_sync_token,
      last_sync_at: new Date().toISOString(),
      sync_status: "ok",
      sync_error: null,
      needs_reconnect: false,
    })
    .eq("user_id", userId);
  return { ok: true, updated, completed, events: changes.events.length };
}
