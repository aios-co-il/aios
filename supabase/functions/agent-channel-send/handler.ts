import { StoredDispatchError } from "../_shared/agent-channel/dispatch-contract.ts";
import { corsHeaders } from "../_shared/cors.ts";
import {
  channelActionDenied,
  loadCarmenAccessRow,
} from "../_shared/carmen/brain-guard.ts";
import { requireAuth } from "../_shared/security.ts";
import {
  ensureDefaultRoutes,
  resolveCarmenAgent,
  serviceClient,
  userHasTenantAccess,
} from "../_shared/agent-channel/store.ts";
import { noCarmenReply } from "./no-carmen.ts";
import { json } from "./respond.ts";
import type { ChannelRequest, SendBody } from "./request.ts";
import { listRoutes } from "./actions/list-routes.ts";
import { channelHealth } from "./actions/health.ts";
import { isParliamentAction, parliamentAction } from "./actions/parliament.ts";
import { persistAssistant } from "./actions/persist.ts";
import { sendToBrain } from "./send/send.ts";

/** The served handler: authorize the caller for the tenant's Carmen, then run the action. */
export async function handleChannelSend(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json(405, { error: "POST only" });
  }

  const auth = await requireAuth(req);
  if (!auth || auth.kind !== "user" || !auth.userId) {
    return json(401, { error: "Unauthorized" });
  }

  let body: SendBody;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Invalid JSON" });
  }

  const channel = await authorizeChannel(auth.userId, body);
  if (channel instanceof Response) {
    return channel;
  }

  try {
    return await runAction(channel);
  } catch (error) {
    if (error instanceof StoredDispatchError) {
      return json(409, {
        error: error.message,
        code: StoredDispatchError.code,
      });
    }

    throw error;
  }
}

/** Tenant membership and the tenant's Carmen, with this user's permissions row. */
async function authorizeChannel(
  userId: string,
  body: SendBody,
): Promise<ChannelRequest | Response> {
  const tenantId = String(body.tenant_id || "").trim();
  if (!tenantId) {
    return json(400, { error: "tenant_id is required" });
  }

  const sb = serviceClient();
  const allowed = await userHasTenantAccess(sb, userId, tenantId);
  if (!allowed) {
    return json(403, { error: "Not a member of this tenant" });
  }

  const action = String(body.action || "send");
  const carmen = await resolveCarmenAgent(sb, tenantId);
  const agentId = carmen?.id ?? "";
  if (!agentId) {
    const reply = noCarmenReply(action);
    console.warn(
      `[agent-channel-send] tenant ${tenantId} has no active Carmen agent (${action})`,
    );
    return json(reply.status, reply.body);
  }
  // Brain routes and permissions belong to the tenant's Carmen; another agent
  // id would sidestep the user's permission row.
  if (body.agent_id && String(body.agent_id) !== agentId) {
    return json(400, { error: "agent_id must be this tenant's Carmen agent" });
  }
  await ensureDefaultRoutes(sb, tenantId, agentId);

  // Per-user brain permissions (Carmen settings → הרשאות).
  const accessRow = await loadCarmenAccessRow(sb, tenantId, agentId, userId);
  return { sb, userId, tenantId, agentId, accessRow, action, body };
}

/** Route the authorized request to its action. */
async function runAction(req: ChannelRequest): Promise<Response> {
  if (req.action === "list_routes") {
    return await listRoutes(req);
  }
  if (req.action === "channel_health") {
    return await channelHealth(req);
  }

  const denied = channelActionDenied(req.action, req.accessRow);
  if (denied) {
    return denied;
  }
  if (isParliamentAction(req.action)) {
    return await parliamentAction(req);
  }
  if (req.action === "persist_assistant") {
    return await persistAssistant(req);
  }
  return await sendToBrain(req);
}
