import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { getErrorMessage } from "../../errors/error-message.ts";

/** Keep action-log failures visible without interrupting the existing workflow. */
export async function logChannelAction(
  sb: SupabaseClient,
  args: {
    tenantId: string;
    agentId: string | null;
    runId?: string | null;
    action: string;
    details: Record<string, unknown>;
    status?: string;
    error?: string | null;
  },
): Promise<void> {
  try {
    await sb.from("agent_action_log").insert({
      tenant_id: args.tenantId,
      agent_id: args.agentId,
      run_id: args.runId ?? null,
      action_type: args.action,
      action_details: args.details,
      status: args.status ?? "success",
      error_message: args.error ?? null,
    });
  } catch (e) {
    console.error("[agent-channel] action log failed", getErrorMessage(e));
  }
}
