import type { DbClient } from "../../supabase-clients.ts";
import type { CarmenSessionRow } from "./contracts.ts";
import { requireOriginChatId } from "../../carmen-session-identity.ts";
import { whereConnectionUser } from "../connection-user-scope.ts";

export const CARMEN_SESSION_IDLE_MINUTES_DEFAULT = 5;

/** Find a live session, throwing on lookup failure so callers cannot start a new one. */
export async function findActiveCarmenSession(
  supabase: DbClient,
  tenantId: string,
  chatId: string,
  connectionUserId: string | null,
  idleMinutes: number = CARMEN_SESSION_IDLE_MINUTES_DEFAULT,
  integrationId?: string | null,
): Promise<CarmenSessionRow | null> {
  // Key the lookup on chat_id only — see carmen-session-identity.ts.
  // Phone is last-speaker metadata and must never select which conversation
  // to continue (same person sits in many groups).
  const origin = requireOriginChatId(chatId);
  if (!origin.ok) {
    return null;
  }
  const activeSessions = supabase
    .from("carmen_whatsapp_sessions")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("status", "active");
  const { data: rows, error: rowsError } = await whereConnectionUser(
    activeSessions,
    connectionUserId,
  )
    .eq("chat_id", origin.chatId)
    .order("created_at", { ascending: false })
    .limit(5);
  if (rowsError) {
    console.error("[carmen] active session lookup failed", {
      tenantId,
      error: rowsError.message,
    });
    throw new Error("Carmen active session lookup failed", {
      cause: rowsError,
    });
  }

  // Preference only, never exclusion: pick the session opened on the SAME
  // integration when one exists (each session records its source channel),
  // otherwise fall back to legacy/NULL rows and finally to the newest row —
  // so pre-migration sessions and cross-channel continuations keep working.
  const list: Array<CarmenSessionRow> = Array.isArray(rows) ? rows : [];
  const data = integrationId
    ? list.find((s) => s.integration_id === integrationId) ||
      list.find((s) => !s.integration_id) ||
      list[0] ||
      null
    : list[0] || null;

  if (!data) {
    return null;
  }

  const lastActivity = new Date(
    data.last_message_at || data.created_at || 0,
  ).getTime();
  const ageMinutes = (Date.now() - lastActivity) / 60000;
  if (ageMinutes > idleMinutes) {
    console.log(
      `[CARMEN] Session ${data.id} idle for ${ageMinutes.toFixed(1)} min (limit ${idleMinutes}) — auto-expiring`,
    );
    await supabase
      .from("carmen_whatsapp_sessions")
      .update({ status: "expired", ended_at: new Date().toISOString() })
      .eq("id", data.id);
    return null;
  }
  return data;
}
