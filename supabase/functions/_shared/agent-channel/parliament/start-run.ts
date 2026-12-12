import type { SendContext } from "../types.ts";
import type { ParliamentState } from "../logic.ts";
import {
  insertMessage,
  type serviceClient,
  setConversationStatus,
} from "../store.ts";

type Db = ReturnType<typeof serviceClient>;

/** Creates the parliament run, marks the chat debating and posts the roster. */
export async function openParliamentRun(
  sb: Db,
  ctx: SendContext,
  seats: Array<string>,
  state: ParliamentState,
): Promise<{ id: string; context: unknown }> {
  const { data: parent, error } = await sb
    .from("agent_runs")
    .insert({
      tenant_id: ctx.tenantId,
      agent_id: ctx.agentId,
      user_id: ctx.userId,
      goal: `Parliament: ${ctx.content.slice(0, 200)}`,
      context: {
        conversation_id: ctx.conversationId,
        brain_route_id: ctx.route.id,
        parliament: state,
      },
      status: "running",
      trigger_source: "parliament",
      conversation_id: ctx.conversationId,
    })
    .select("id, context")
    .single();
  if (error || !parent) {
    throw new Error(
      `Failed to create parliament run: ${error?.message || "unknown"}`,
    );
  }

  await setConversationStatus(sb, ctx.conversationId, "debating");
  await insertMessage(sb, {
    tenant_id: ctx.tenantId,
    conversation_id: ctx.conversationId,
    role: "system",
    speaker: "carmen",
    channel: "parliament",
    content: `שואלים את הצוות ⚡ ${seats.join(" · ")}`,
    event_type: "progress",
    correlation_id: parent.id,
    metadata: { parliament_run_id: parent.id, round: 1 },
  });
  return parent;
}
