/**
 * What happens when the worker refuses a project message because claude.ai replaced the
 * project's coordinator session (aios#1624): read where the route points now, or keep the
 * message until a new coordinator takes the route over.
 */
import type { DbClient } from "../supabase-clients.ts";
import { alertOwnerParked } from "./alert.ts";
import { type ProjectRoute, SESSION_REFUSED } from "./route.ts";
import type { ProjectSend } from "./send.ts";

/** The session the route names now, or null when it cannot be read. */
export async function currentSession(
  sb: DbClient,
  route: ProjectRoute,
): Promise<string | null> {
  const { data, error } = await sb
    .from("carmen_project_routes")
    .select("cloud_session_id")
    .eq("tenant_id", route.tenant_id)
    .eq("id", route.id)
    .maybeSingle();
  if (error) {
    console.error(
      `[project-routes] ${route.label}: route reread failed: ${error.message}`,
    );
    return null;
  }
  return data?.cloud_session_id ?? null;
}

/** What became of a refused message: kept or not, and whether this failure is a new one. */
type Parked = { kept: false } | { kept: true; firstFailure: boolean };

/**
 * Keeps the refused message on the request, to be sent when the route moves to a live session,
 * and alerts the owner on WhatsApp the first time the route fails. A later message of the same
 * failure is kept with firstFailure false, so its chat is not told again.
 */
export async function parkRequest(
  sb: DbClient,
  send: ProjectSend,
  requestId: string,
  prompt: string,
): Promise<Parked> {
  const { data: alert, error } = await sb.rpc("carmen_project_park_request", {
    p_tenant_id: send.tenantId,
    p_request_id: requestId,
    p_prompt: prompt,
    p_error: SESSION_REFUSED,
  });
  if (error) {
    console.error(
      `[project-routes] request ${requestId} not parked: ${error.message}`,
    );
    return { kept: false };
  }
  if (alert === true) {
    await alertOwnerParked(sb, send);
  }
  return { kept: true, firstFailure: alert === true };
}

/**
 * Ends the route's failure once its session took a message that was sent after it, so the next
 * failure is told again. A failure marked while this message was on its way stays.
 */
export async function clearSessionFailure(
  sb: DbClient,
  route: ProjectRoute,
  sentAfter: Date,
): Promise<void> {
  const { error } = await sb
    .from("carmen_project_routes")
    .update({ session_failed_at: null })
    .eq("tenant_id", route.tenant_id)
    .eq("id", route.id)
    .lt("session_failed_at", sentAfter.toISOString());
  if (error) {
    console.error(
      `[project-routes] ${route.label}: failure mark not cleared: ${error.message}`,
    );
  }
}
