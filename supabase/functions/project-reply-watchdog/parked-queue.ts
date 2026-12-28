/** The parked requests: reading them, moving their status, and sending one to its project. */
import type { DbClient } from "../_shared/supabase-clients.ts";
import { deliverFollowup } from "../_shared/agent-channel/claude-session.ts";
import { followupStore } from "../_shared/agent-channel/claude-session-store.ts";
import { clearSessionFailure } from "../_shared/project-routes/refused.ts";
import type { ProjectRoute } from "../_shared/project-routes/route.ts";

/** Messages sent, and messages dropped, in one run, so a run stays inside the time limit. */
export const PARKED_PER_RUN = 10;

/** A parked request: its prompt and where it came from. */
export type ParkedRequest = {
  id: string;
  tenant_id: string;
  route_id: string;
  conversation_id: string;
  created_at: string;
  parked_prompt: string | null;
  reply_whatsapp: unknown;
};

const PARKED_COLUMNS =
  "id, tenant_id, route_id, conversation_id, created_at, parked_prompt, reply_whatsapp";

export type SendResult = "sent" | "refused" | "unconfirmed";

/** Parked chat messages of a time range, oldest first, without those of the skipped routes. */
export async function parkedBetween(
  sb: DbClient,
  range: { from: number; to: number },
  limit = PARKED_PER_RUN,
  skipRoutes: ReadonlySet<string> = new Set(),
): Promise<Array<ParkedRequest>> {
  // tenant-scope: a cron pass over every tenant; each row's route, send and update use its tenant_id.
  let query = sb
    .from("carmen_project_requests")
    .select(PARKED_COLUMNS)
    .eq("kind", "chat")
    .eq("status", "parked")
    .not("parked_prompt", "is", null)
    .gt("created_at", new Date(range.from).toISOString())
    .lt("created_at", new Date(range.to).toISOString());
  if (skipRoutes.size > 0) {
    query = query.not("route_id", "in", `(${[...skipRoutes].join(",")})`);
  }
  const { data, error } = await query.order("created_at").limit(limit);
  if (error) {
    throw new Error(`parked requests lookup: ${error.message}`);
  }
  return data ?? [];
}

/** Updates the request if it still has the given status; false when it moved meanwhile. */
export async function moveParked(
  sb: DbClient,
  request: ParkedRequest,
  from: "parked" | "sent",
  to: {
    status?: "parked" | "sent" | "failed";
    error?: string;
    parked_prompt?: null;
    watch?: null;
  },
): Promise<boolean> {
  const { data, error } = await sb
    .from("carmen_project_requests")
    .update(to)
    .eq("tenant_id", request.tenant_id)
    .eq("id", request.id)
    .eq("status", from)
    .select("id")
    .maybeSingle();
  if (error) {
    throw new Error(`parked request update: ${error.message}`);
  }
  return data !== null;
}

/**
 * Hands the prompt to the claude-session worker, as a live message is (deliver.ts). "refused"
 * only when it is certain that nothing was sent.
 */
export async function deliverParked(
  sb: DbClient,
  request: ParkedRequest,
  route: ProjectRoute,
  prompt: string,
): Promise<SendResult> {
  const startedAt = new Date();
  const store = followupStore(
    sb,
    {
      tenantId: request.tenant_id,
      conversationId: request.conversation_id,
    },
    route.cloud_session_id,
    "project",
  );
  try {
    if (!(await deliverFollowup({ store, prompt }))) {
      return "refused";
    }
  } catch (error) {
    // Any failure on the way may have left the message in the queue.
    console.error(
      "[project-reply-watchdog] parked message unconfirmed",
      request.id,
      error instanceof Error ? error.message : String(error),
    );
    return "unconfirmed";
  }
  await clearSessionFailure(sb, route, startedAt);
  return "sent";
}
