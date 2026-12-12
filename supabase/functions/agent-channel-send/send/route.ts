import {
  type BrainLevel,
  brainLevel,
} from "../../_shared/carmen/brain-access.ts";
import { brainDenied } from "../../_shared/carmen/brain-guard.ts";
import type { BrainRouteRow } from "../../_shared/agent-channel/types.ts";
import { loadRoute } from "../../_shared/agent-channel/store.ts";
import { json } from "../respond.ts";
import type { ChannelRequest } from "../request.ts";

export type RouteChoice =
  { route: BrainRouteRow; level: BrainLevel } | { response: Response };

/** The brain the body names, if this user holds a grant for it. */
export async function chooseRoute({
  sb,
  tenantId,
  body,
  accessRow,
}: ChannelRequest): Promise<RouteChoice> {
  const route = await loadRoute(sb, tenantId, {
    routeId: body.brain_route_id ? String(body.brain_route_id) : null,
    slug: body.brain_slug ? String(body.brain_slug) : null,
  });
  if (!route) {
    return { response: json(400, { error: "brain route not found" }) };
  }

  // Each route is its own grant. Parliament included: its seats (Cursor,
  // Claude, …) only answer a read-only round, so a "parliament" grant does not
  // need the seat brains' own grants.
  const level = brainLevel(accessRow, route.slug);
  if (!level) {
    return { response: brainDenied("brain") };
  }
  return { route, level };
}

/** Pin the conversation (when given) to the chosen brain route. */
export async function selectRoute(
  { sb, tenantId, agentId, body }: ChannelRequest,
  route: BrainRouteRow,
): Promise<Response> {
  if (body.conversation_id) {
    await sb
      .from("ai_conversations")
      .update({
        brain_route_id: route.id,
        routing_mode: route.route_type,
        agent_id: agentId,
      })
      .eq("id", String(body.conversation_id))
      .eq("tenant_id", tenantId);
  }
  return json(200, { ok: true, route });
}
