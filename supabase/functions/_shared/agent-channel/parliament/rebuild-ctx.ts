import type { Tables } from "../../database.types.ts";
import type { SendContext } from "../types.ts";
import { type ParliamentState, parseBrainRoute } from "../logic.ts";
import { serviceClient } from "../store.ts";

/** The send context of a stored run, for launching more seat rounds. */
export async function rebuildCtx(
  run: Pick<
    Tables<"agent_runs">,
    "tenant_id" | "user_id" | "agent_id" | "goal"
  >,
  conversationId: string,
  state: ParliamentState,
): Promise<SendContext> {
  const sb = serviceClient();
  const { data: conv } = await sb
    .from("ai_conversations")
    .select("brain_route_id")
    .eq("id", conversationId)
    .maybeSingle();
  const routeId = conv?.brain_route_id;
  const { data: storedRoute } = routeId
    ? await sb
        .from("agent_brain_routes")
        .select("*")
        .eq("id", routeId)
        .maybeSingle()
    : { data: null };
  const route = parseBrainRoute(storedRoute);
  return {
    tenantId: run.tenant_id,
    userId: run.user_id || "system",
    agentId: run.agent_id,
    conversationId,
    route: route || {
      id: routeId || `fallback-parliament-${conversationId}`,
      tenant_id: run.tenant_id,
      agent_id: run.agent_id,
      slug: "parliament",
      label: "פרלמנט",
      route_type: "parliament",
      provider: "parliament",
      connection_id: null,
      config: { seats: ["cursor", "grok", "codex"], rounds: 1 },
      active: true,
    },
    content: state.topic || run.goal,
    inputMode: "typed",
    idempotencyKey: crypto.randomUUID(),
    history: [],
  };
}
