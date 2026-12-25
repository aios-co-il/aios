import type { DbClient } from "../../_shared/supabase-clients.ts";
import { loadCarmenAgent } from "../../_shared/carmen/load-carmen-agent.ts";
import { executeApprovedDirectTool } from "./execute-approved.ts";
import { queueDirectToolApproval } from "./queue-approval.ts";
import { whatsAppApprovalNotifier } from "./approval-message.ts";
import { directSender, isDirectSendTool } from "./direct-send.ts";
import { json } from "./response.ts";
import type { DirectToolDependencies } from "./dependencies.ts";
import { z } from "npm:zod@3.25.76";
import type { RunBody } from "../run/contracts.ts";
import { resolveDirectCaller } from "./caller.ts";
import { executeTool } from "../tool-execution/execute.ts";
import { asUuidOrNull } from "../../_shared/uuid.ts";
import { keepCarmenPulseTools } from "../pulse-refresh/tool-pool.ts";
import { directToolPool } from "../../_shared/carmen-direct-tools.mjs";
import { ALL_TOOLS } from "../tool-catalog.ts";
import { MANAGER_ROLES } from "../../_shared/carmen/manager-roles.ts";
import { classifyDirectTool } from "../../_shared/carmen-direct-tools.mjs";
import { clientCardSendRefusal, runsAsCarmen } from "./peer-caller.ts";
import { ownClaudeNotify } from "./own-claude-reminder.ts";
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
  function needsApproval(toolName: string) {
    return !asCarmen && classifyDirectTool(toolName) === "approval";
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
  const ownCall = { caller, name, tenantId, userId };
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
  function queue() {
    return queueDirectToolApproval(
      supabase,
      queued,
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
  // row, the hourly limit and a copy to the requester (direct-send.ts).
  if (dependencies.directSend && isDirectSendTool(name)) {
    const call = { ...queued, run: runTool };
    return (await dependencies.directSend(supabase, call)) ?? queue();
  }

  try {
    const result = await runTool();

    return json({ result });
  } catch (e) {
    return json({
      result: { error: String((e as Error | null)?.message ?? e) },
    });
  }
}

/** `direct_tool` (carmen-tools-mcp); each field is narrowed where it is used. */
export const directToolSchema = z.object({
  action: z.string().optional().catch(undefined),
  caller: z.unknown(),
  approval_id: z.string().optional().catch(undefined),
  approved_by: z.unknown(),
  name: z.unknown(),
  args: z.record(z.unknown()).catch({}),
});

/** Direct callers may omit fields; the HTTP boundary supplies defaults before dispatch. */
export type DirectToolRequest = Partial<z.infer<typeof directToolSchema>>;

export interface DirectToolBody extends Pick<RunBody, "tenant_id" | "user_id"> {
  direct_tool?: DirectToolRequest | null;
}
