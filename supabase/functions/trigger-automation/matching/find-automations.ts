import { checkCarmenSession } from "./carmen-session.ts";
import { findFlowAutomations } from "./flow-automations.ts";
import {
  findTriggerAutomations,
  readSharedAutomationIds,
} from "./trigger-automations.ts";

/** The body of a trigger request (not a run of one automation by id). */
interface AutomationPayload {
  trigger_type?: string;
  data?: any;
  tenant_id?: string;
  /** 'crm' runs only CRM automations; anything else also matches flows. */
  source?: "crm" | "flow";
}

export type MatchedAutomations =
  | { echo: true }
  | {
      echo: false;
      automations: Array<any>;
      payloadData: any;
      tenantId: string;
    };

/** Runs one automation by id (tests, enrolling leads, reruns, resumes). */
async function loadDirectAutomation(
  supabase: any,
  requestBody: any,
  resumeAfterStepId: string | null,
): Promise<MatchedAutomations> {
  const { data: automation, error: fetchError } = await supabase
    .from("automations")
    .select("*")
    .eq("id", requestBody.automationId)
    .single();
  if (fetchError) {
    console.error("Error fetching automation by ID:", fetchError);
    throw fetchError;
  }
  if (!automation) {
    throw new Error(`Automation not found: ${requestBody.automationId}`);
  }
  return {
    echo: false,
    automations: [automation],
    payloadData: requestBody.payload || requestBody.data || requestBody,
    // A resumed run keeps the org it paused in: a shared automation runs in
    // the org whose lead triggered it, not in its owner's.
    tenantId:
      resumeAfterStepId && typeof requestBody.tenant_id === "string"
        ? requestBody.tenant_id
        : automation.tenant_id,
  };
}

/**
 * The automations this request runs: one by id, or every active automation
 * and flow of the org (own or shared in) that the trigger matches. CRM events
 * (`source: "crm"`) never start flows. `echo` means drop the request.
 */
export async function findAutomations(
  supabase: any,
  requestBody: any,
  resumeAfterStepId: string | null,
): Promise<MatchedAutomations> {
  if (requestBody.automationId) {
    return loadDirectAutomation(supabase, requestBody, resumeAfterStepId);
  }
  const payload: AutomationPayload = requestBody;
  const payloadData = payload.data;
  const sharedIds = await readSharedAutomationIds(supabase, payload.tenant_id);
  let automations = await findTriggerAutomations(supabase, payload, sharedIds);
  if (payload.source !== "crm") {
    const session = await checkCarmenSession(
      supabase,
      payload.tenant_id,
      payloadData,
    );
    if (session.echo) {
      return session;
    }
    const flows = await findFlowAutomations(
      supabase,
      payload,
      payloadData,
      sharedIds,
      automations,
      session.hasActiveCarmenSession,
    );
    automations = [...automations, ...flows];
  }
  return {
    echo: false,
    automations,
    payloadData,
    tenantId: payload.tenant_id as string,
  };
}
