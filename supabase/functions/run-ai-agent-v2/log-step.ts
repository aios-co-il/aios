import type { DbClient } from "../_shared/supabase-clients.ts";
import type { TablesInsert } from "../_shared/database.types.ts";
import type { RunRow } from "./rows.ts";

/** Persist one trace step with its model usage and outcome. */
export async function logStep(
  supabase: DbClient,
  run: RunRow,
  stepIndex: number,
  stepKind:
    | "plan"
    | "tool"
    | "observation"
    | "reflection"
    | "final"
    | "approval_pending",
  details: {
    thought?: string;
    tool_name?: string | null;
    tool_input?: TablesInsert<"agent_approval_queue">["tool_input"];
    observation?: TablesInsert<"agent_action_log">["observation"];
    status?: "success" | "error" | "pending";
    error_message?: string;
    tokens_in?: number;
    tokens_out?: number;
    duration_ms?: number;
  },
) {
  await supabase.from("agent_action_log").insert({
    tenant_id: run.tenant_id,
    agent_id: run.agent_id,
    run_id: run.id,
    step_index: stepIndex,
    step_kind: stepKind,
    action_type: stepKind,
    action_details: {
      tool_name: details.tool_name ?? null,
      tool_input: details.tool_input ?? null,
    },
    thought: details.thought ?? null,
    observation: details.observation ?? null,
    status: details.status ?? "success",
    error_message: details.error_message ?? null,
    tokens_in: details.tokens_in ?? null,
    tokens_out: details.tokens_out ?? null,
    duration_ms: details.duration_ms ?? null,
    model: run.model,
  } satisfies TablesInsert<"agent_action_log">);
}
