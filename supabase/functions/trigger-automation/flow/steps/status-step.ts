import { resolveStatusRecordId } from "../../../_shared/automation-status/records.ts";
import { serviceClient } from "../../../_shared/supabase-clients.ts";
import { executeStatusUpdate } from "../../executors/status-update.ts";
import { moveLeadStatus } from "../../lead-statuses.ts";
import {
  fireLeadStatusChanged,
  firesStatusTriggers,
} from "../../status-fanout.ts";
import type { StepCall, StepOutcome } from "./types.ts";

/**
 * When the step starts status-change automations, one tenant-scoped
 * compare-and-set writes the status and the step's date field and yields the
 * exact transition. Without a transition only the date field is left to
 * write: writing the status again could undo someone else's change (AIO-611).
 */
export async function statusStep(call: StepCall): Promise<StepOutcome> {
  const { context, stepConfig, stepData } = call;
  const { tenantId, execution } = context;
  const statusLeadId = firesStatusTriggers(stepConfig)
    ? resolveStatusRecordId("lead", stepData)
    : null;
  const statusChange = statusLeadId
    ? await moveLeadStatus(serviceClient(), tenantId, statusLeadId, stepConfig)
    : null;
  const response: any = statusChange
    ? { success: true, entity: "lead", ...statusChange }
    : await executeStatusUpdate(
        context.supabase,
        statusLeadId ? { ...stepConfig, status: undefined } : stepConfig,
        stepData,
      );
  if (statusChange) {
    response.status_triggers = await fireLeadStatusChanged(statusChange, {
      tenantId,
      depth: execution.executionDepth,
      chain: [...execution.executionChain, execution.loopKey],
    });
  }
  call.state.previousStepOutput = response;
  return { response };
}
