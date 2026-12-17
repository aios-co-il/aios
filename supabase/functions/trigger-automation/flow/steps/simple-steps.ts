import { executeGreenApiToCampaigner } from "../../executors/campaigner-message.ts";
import { executeCreateLead } from "../../executors/create-lead.ts";
import { executeCreateTask } from "../../executors/create-task.ts";
import { executeAddClientUpdate } from "../../executors/crm-updates.ts";
import { executeCreateManychatSubscriber } from "../../executors/manychat-create-subscriber.ts";
import {
  executeRunManusTask,
  executeSendManusMessage,
} from "../../executors/manus.ts";
import { executeSendSignature } from "../../executors/send-signature.ts";
import type { StepCall, StepOutcome } from "./types.ts";

/** An executor; `automationTenantId` is the automations row's tenant, which a named line must belong to. */
type Executor = (
  supabase: any,
  config: any,
  data: any,
  tenantId: string,
  automationTenantId: string | null,
) => Promise<unknown>;

/** A step that only runs its executor; its response is the next step's input. */
function simple(executor: Executor) {
  return async (call: StepCall): Promise<StepOutcome> => {
    const response = await executor(
      call.context.supabase,
      call.stepConfig,
      call.stepData,
      call.context.tenantId,
      call.automation.tenant_id ?? null,
    );
    call.state.previousStepOutput = response;
    return { response };
  };
}

export const SIMPLE_STEPS: Record<
  string,
  (call: StepCall) => Promise<StepOutcome>
> = {
  add_client_update: simple(executeAddClientUpdate),
  create_task: simple(executeCreateTask),
  create_lead: simple(executeCreateLead),
  send_signature: simple(executeSendSignature),
  create_manychat_subscriber: simple(executeCreateManychatSubscriber),
  send_greenapi_to_campaigner: simple(executeGreenApiToCampaigner),
  run_manus_task: simple(executeRunManusTask),
  send_manus_direct: simple(executeSendManusMessage),
};
