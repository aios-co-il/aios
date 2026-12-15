import type { DbClient } from "../../../supabase-clients.ts";
import { whereConnectionUser } from "../../connection-user-scope.ts";
import type { CarmenContext } from "../contracts.ts";

/**
 * HARD GUARD: if no flow-based Carmen automation is pinned to this integration,
 * Carmen must stay completely silent on this channel — even if a stale session
 * of this integration (or a legacy one with none) is still marked active.
 * Auto-end any such stale sessions so they can't keep the channel "warm".
 * Another integration's session is left alone: the same chat often reaches a
 * second line (the operator's Green API phone mirrors their DM to Carmen's
 * Manus number), and ending it there closed Carmen's live session (AIO-428).
 */
export async function endStaleSessions(
  supabase: DbClient,
  ctx: CarmenContext,
  chatId: string,
): Promise<{ handled: false; reason: string }> {
  const { tenantId, integrationId, connectionUserId } = ctx;
  const activeSessionIds = supabase
    .from("carmen_whatsapp_sessions")
    .select("id, integration_id")
    .eq("tenant_id", tenantId)
    .eq("status", "active");
  const { data: active, error: staleError } = await whereConnectionUser(
    activeSessionIds,
    connectionUserId,
  )
    .eq("chat_id", chatId)
    .limit(5);
  if (staleError) {
    console.error("[carmen] stale session lookup failed", {
      tenantId,
      error: staleError.message,
    });
    return { handled: false, reason: "no_automation_for_integration" };
  }
  const sessions: Array<{ id: string; integration_id: string | null }> =
    active || [];
  const stale = sessions.filter((s) =>
    staleOnThisIntegration(s.integration_id, integrationId),
  );
  if (stale.length > 0) {
    const ids = stale.map((s) => s.id);
    await supabase
      .from("carmen_whatsapp_sessions")
      .update({ status: "ended", ended_at: new Date().toISOString() })
      .in("id", ids);
    console.log(
      "[carmen] No automation pinned to integration — ended stale sessions",
      { integrationId, ids },
    );
  }
  return { handled: false, reason: "no_automation_for_integration" };
}

/**
 * Whether a session found on a line with no Carmen automation is that line's
 * own: it ran on this integration, or it predates integration pinning. A
 * caller that names no integration keeps ending every session of the chat.
 */
function staleOnThisIntegration(
  sessionIntegrationId: string | null | undefined,
  integrationId: string | null | undefined,
): boolean {
  return (
    !integrationId ||
    !sessionIntegrationId ||
    sessionIntegrationId === integrationId
  );
}
