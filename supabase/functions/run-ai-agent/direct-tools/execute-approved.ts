import { toolResultMetadata } from "../tool-result-metadata.ts";
import type { Json } from "../../_shared/database.types.ts";
import { resolveDirectCaller } from "./caller.ts";
import { asUuidOrNull } from "../../_shared/uuid.ts";
import type { DirectToolRequest } from "./request.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { ToolExecutor } from "../tool-execution/route.ts";
import { json } from "./response.ts";

/** Executes the same service-approved row and records its terminal status afterwards. */
export async function executeApprovedDirectTool(
  req: DirectToolRequest,
  supabase: DbClient,
  executeTool: ToolExecutor,
): Promise<Response> {
  const { data: row } = await supabase
    .from("agent_approval_queue")
    .select("*")
    .eq("id", req.approval_id as string)
    .maybeSingle();

  if (!row || row.action_type !== "agent_direct_tool") {
    return json({ error: "approval_not_found" }, 404);
  }

  if (row.status === "executed" || row.status === "rejected") {
    return json({ error: `approval_${row.status}` }, 409);
  }

  const scope = await resolveDirectCaller(
    supabase,
    row.tenant_id,
    row.requested_by,
  );
  let result: unknown;
  let failed = false;

  try {
    result = await executeTool({
      name: row.tool_name as string,
      args: (row.tool_input || {}) as Record<string, unknown>,
      supabase,
      tenantId: row.tenant_id,
      userId: scope.userId,
      callerCampaignerId: scope.campaignerId,
      agentId: row.agent_id,
      callerRole: scope.role,
      callerManagedAgencyIds: scope.managedAgencyIds,
      callerPhone: null,
      waNotify: null,
      surface: "agent_direct",
      conversationId: null,
      approval: { outOfBand: true, approvalId: row.id },
    });
    const metadata = toolResultMetadata(result);
    failed = !!metadata?.error || !!metadata?.pending_approval;
  } catch (e) {
    failed = true;
    const message =
      e !== null &&
      (typeof e === "object" || typeof e === "function") &&
      "message" in e
        ? e.message
        : undefined;
    result = { error: String(message ?? e) };
  }

  await supabase
    .from("agent_approval_queue")
    .update({
      status: failed ? "failed" : "executed",
      approved_by: asUuidOrNull(req.approved_by) || row.requested_by,
      approved_at: row.approved_at || new Date().toISOString(),
      executed_at: new Date().toISOString(),
      // Generated JSON column boundary; AIO-528 tracks validation of stored approval payloads.
      execution_result: result as Json,
    })
    .eq("id", row.id);

  return json({ success: !failed, result }, failed ? 400 : 200);
}
