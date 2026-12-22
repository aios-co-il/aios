import { allowedRoutes } from "../../_shared/carmen/brain-access.ts";
import { chatRoutes } from "../../_shared/carmen/main-chat.ts";
import { ensureDefaultRoutes } from "../../_shared/agent-channel/store.ts";
import { json } from "../respond.ts";
import type { ChannelRequest } from "../request.ts";

/** The brains this user may pick (one, where the chat is with the main agent); restricted when they have a permissions row. */
export async function listRoutes(req: ChannelRequest): Promise<Response> {
  const routes = chatRoutes(
    allowedRoutes(
      await ensureDefaultRoutes(req.sb, req.tenantId, req.agentId),
      req.accessRow,
    ),
  );
  return json(200, {
    ok: true,
    routes,
    agent_id: req.agentId,
    // true when this user has a permissions row: the list is exact, even if empty.
    restricted: !!req.accessRow,
  });
}
