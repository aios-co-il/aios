import type { DbClient } from "../../_shared/supabase-clients.ts";
import { loadCarmenAgent } from "../../_shared/carmen/load-carmen-agent.ts";
import { executeApprovedDirectTool } from "./execute-approved.ts";
import { queueDirectToolApproval, type QueueReason } from "./queue-approval.ts";
import { whatsAppApprovalNotifier } from "./approval-message.ts";
import { directSender, isDirectSendTool } from "./direct-send.ts";
import { json } from "./response.ts";
import type { DirectToolDependencies } from "./dependencies.ts";
import type { DirectToolBody } from "./request.ts";
import { resolveDirectCaller } from "./caller.ts";
import { executeTool } from "../tool-execution/execute.ts";
import { asUuidOrNull } from "../../_shared/uuid.ts";
import { keepCarmenPulseTools } from "../pulse-refresh/tool-pool.ts";
import { ALL_TOOLS } from "../tool-catalog.ts";
import { MANAGER_ROLES } from "../../_shared/carmen/manager-roles.ts";
import {
  classifyDirectTool,
  directToolPool,
} from "../../_shared/carmen-direct-tools.mjs";
import { clientCardSendRefusal, runsAsCarmen } from "./peer-caller.ts";
import { runChatApprovedAd } from "./chat-approved-ads.ts";
import { ownClaudeNotify } from "./own-claude-reminder.ts";
import { ownClaudeSends } from "./own-claude-send.ts";
import { isMemberClaude, memberScopeOf, memberTools } from "./member-caller.ts";

export type { DirectToolDependencies } from "./dependencies.ts";

// ===========================
// DIRECT TOOL MODE (carmen-tools-mcp)
// ===========================
// Coding agents (Claude Direct / Cursor Direct) call Carmen's tools without her LLM.
// Same executeTool, same role scoping and per-tool approval gates; tools that would
// act immediately but are sensitive are queued for approval instead (see
// _shared/carmen-direct-tools.mjs). Service-role callers only.
/** Handles service-only direct calls, keeping approved execution ahead of ordinary tool resolution. */
export async function handleDirectTool(
  bodyJson: DirectToolBody,
  supabase: DbClient,
  dependencies: DirectToolDependencies = {
    executeTool,
    notifyApproval: whatsAppApprovalNotifier(),
    directSend: directSender(),
  },
): Promise<Response> {
  const req = bodyJson.direct_tool || {};
  const caller =
    String(req.caller || "agent")
      .replace(/[^a-z0-9_-]/gi, "")
      .slice(0, 40) || "agent";

  if (req.action === "execute_approved") {
    return executeApprovedDirectTool(req, supabase, dependencies.executeTool);
  }

  const tenantId = String(bodyJson.tenant_id || "");
  const userId = asUuidOrNull(bodyJson.user_id);

  if (!tenantId || !userId) {
    return json({ error: "tenant_id and user_id are required" }, 400);
  }

  const agent = await loadCarmenAgent(supabase, tenantId, { activeOnly: true });

  if (!agent) {
    return json({ error: "No active Carmen agent for tenant" }, 404);
  }

  const scope = await resolveDirectCaller(supabase, tenantId, userId);
  const asCarmen = (dependencies.runsAsCarmen ?? runsAsCarmen)(caller);
  const ownSends = await ownClaudeSends(supabase, tenantId, caller);
  function needsApproval(toolName: string) {
    return (
      !asCarmen &&
      !ownSends.has(toolName) &&
      classifyDirectTool(toolName) === "approval"
    );
  }
  const disabledTools: Array<string> = agent.disabled_tools || [];
  // The same pulse tools as Carmen's chat, past a narrow allowed_tools.
  const pool = keepCarmenPulseTools(
    directToolPool(ALL_TOOLS, {
      allowedTools: agent.allowed_tools || [],
      disabledTools,
      isManager: !!scope.role && MANAGER_ROLES.includes(scope.role),
    }),
    ALL_TOOLS,
    { isCarmen: true, disabledTools },
  );
  const asMember = isMemberClaude(caller, scope);
  const offered = asMember ? memberTools(pool, scope) : pool;

  if (req.action === "list") {
    return json({
      tools: offered.map((t) => ({
        ...t,
        requires_approval: needsApproval(t.name),
      })),
    });
  }

  if (req.action !== "call") {
    return json({ error: "unknown direct_tool action" }, 400);
  }

  const name = String(req.name || "");
  const args = req.args && typeof req.args === "object" ? req.args : {};

  if (!offered.some((t) => t.name === name)) {
    return json({ error: `tool_not_available: ${name}` }, 403);
  }

  const agentId = agent.id;
  const ownCall = { caller, name, tenantId, userId, asCarmen };
  async function runTool() {
    return dependencies.executeTool({
      name,
      args: args as Record<string, unknown>,
      supabase,
      tenantId,
      userId,
      callerCampaignerId: scope.campaignerId,
      agentId,
      callerRole: scope.role,
      callerManagedAgencyIds: scope.managedAgencyIds,
      callerPhone: null,
      waNotify: await ownClaudeNotify(supabase, ownCall),
      surface: "agent_direct",
      conversationId: null,
      memberScope: asMember
        ? await memberScopeOf(supabase, tenantId, scope)
        : null,
      sendLogged: ownSends.has(name),
    });
  }

  const queued = {
    tenantId,
    agentId,
    userId,
    caller,
    callerRole: scope.role,
    name,
    args: args as Record<string, unknown>,
  };
  function queue(reason: QueueReason | null = null) {
    return queueDirectToolApproval(
      supabase,
      { ...queued, reason },
      dependencies.notifyApproval,
    );
  }

  // Never queued for a peer: a client-card send is refused with the way to
  // send it directly (peer-caller.ts, David's 13.12 decision).
  if (asCarmen && name === "send_message" && args.contact_type === "client") {
    return json({ result: clientCardSendRefusal() });
  }
  if (needsApproval(name)) {
    return queue();
  }

  // A send in the requester's name that runs without the queue gets a log
  // row, the hourly limit and a copy to the requester (direct-send.ts). One a
  // member's own Claude starts gets the same without the copy.
  const ownClaude = ownSends.has(name);
  if (ownClaude || (dependencies.directSend && isDirectSendTool(name))) {
    const call = { ...queued, ownClaude, run: runTool };
    const sent = await dependencies.directSend?.(supabase, call);
    return sent instanceof Response ? sent : queue(sent);
  }

  try {
    const answer = await runTool();
    // The approval David gave in his Claude chat is the only one his ads need.
    const { runApproval } = dependencies;
    const result = await runChatApprovedAd(ownCall, answer, runApproval);

    return json({ result });
  } catch (e) {
    const error = String((e as Error | null)?.message ?? e);
    return json({ result: { error } });
  }
}
