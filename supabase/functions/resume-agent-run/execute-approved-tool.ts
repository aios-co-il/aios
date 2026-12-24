import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { executeAgentTool } from "../_shared/agent-tools/execute-tool.ts";
import { readStoredAgentToolRow } from "../_shared/agent-tools/read-agent-tool.ts";

/** Run the approved tool handler for a queue row, when the row is valid. */
export async function executeApprovedTool(
  supabase: SupabaseClient,
  approval: {
    tenant_id: string;
    agent_id: string | null;
    run_id: string | null;
    tool_name: string | null;
    tool_input: unknown;
  },
  toolRow: unknown,
  approvalId: string,
  reviewerId: string,
): Promise<Record<string, unknown>> {
  const parsedTool = toolRow ? readStoredAgentToolRow(toolRow) : null;
  if (!parsedTool || !approval.run_id || !approval.agent_id) {
    const raw = toolRow as {
      handler_kind?: string;
      handler_ref?: string;
    } | null;
    if (raw?.handler_kind === "edge" && raw.handler_ref) {
      return { ok: false, error: "invalid_stored_tool" };
    }
    return { ok: true, note: "no handler — manual or internal tool" };
  }
  try {
    return await executeAgentTool(
      supabase,
      parsedTool,
      (approval.tool_input ?? {}) as Record<string, unknown>,
      {
        id: approval.run_id,
        tenant_id: approval.tenant_id,
        agent_id: approval.agent_id,
      },
      { approval_id: approvalId, approved_by: reviewerId },
    );
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    return { ok: false, error: message };
  }
}
