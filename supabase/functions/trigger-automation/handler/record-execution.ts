import { summarizeExecution } from "../execution-summary.ts";
import type { ExecutionContext } from "./safety-guards.ts";

/**
 * Records the run only if at least one automation actually ran (conditions
 * met, not skipped), with its final status.
 */
export async function recordExecution(
  supabase: any,
  requestBody: any,
  tenantId: string,
  context: ExecutionContext,
  executionStartTime: number,
  results: Parameters<typeof summarizeExecution>[0],
) {
  const summary = summarizeExecution(results);
  if (!(summary.actions_count > 0)) {
    return;
  }
  const { error: execInsertError } = await supabase
    .from("automation_executions")
    .insert({
      execution_id: context.executionId,
      tenant_id: requestBody.tenant_id || tenantId || null,
      automation_id: requestBody.automationId || null,
      trigger_type: requestBody.trigger_type || null,
      entity_id: context.entityKey !== "no-entity" ? context.entityKey : null,
      depth: context.executionDepth,
      started_at: new Date(executionStartTime).toISOString(),
      finished_at: new Date().toISOString(),
      ...summary,
    });
  if (execInsertError) {
    console.error(
      "[trigger-automation] execution record insert failed:",
      execInsertError,
    );
  }
}
