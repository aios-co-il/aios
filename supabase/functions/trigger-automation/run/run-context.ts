import type { ExecutionContext } from "../handler/safety-guards.ts";
import type { AutomationRunCaller } from "../run-caller.ts";

/** What every automation of one request runs with. */
export type RunContext = {
  supabase: any;
  requestBody: any;
  payloadData: any;
  tenantId: string;
  runCaller: AutomationRunCaller | null;
  /** The delay step a resumed run continues after (AIO-611). */
  resumeAfterStepId: string | null;
  executionStartTime: number;
  execution: ExecutionContext;
};

/** The event type: the request's, else the automation's own trigger. */
export function runTriggerType(context: RunContext, automation: any) {
  return context.requestBody.trigger_type || automation.trigger_type;
}
