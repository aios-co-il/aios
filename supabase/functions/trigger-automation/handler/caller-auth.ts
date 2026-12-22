import { authorizeTenantCaller } from "../../_shared/automation-run-auth.ts";
import { userClient } from "../../_shared/supabase-clients.ts";
import { resumeDelayStepId } from "../delay-step.ts";
import {
  automationRunCaller,
  type AutomationRunCaller,
} from "../run-caller.ts";
import { jsonResponse } from "./http.ts";

/** Who the run acts for, and the delay step it resumes after; or the refusal. */
export type CallerCheck =
  | { response: Response }
  | {
      response: null;
      runCaller: AutomationRunCaller | null;
      resumeAfterStepId: string | null;
      /** The request came from the service role: another edge function, a webhook intake or a cron. */
      isServiceCaller: boolean;
    };

/**
 * Running one automation by id (tests, enrolling leads, reruns) is limited
 * to the service role and to members of the automation's own tenant
 * (AIO-707): any member may enroll leads, not only the owner. Only the
 * service role may resume after a delay step (AIO-611): the delay worker.
 */
export async function checkDirectRunCaller(
  supabase: any,
  req: Request,
  requestBody: any,
  serviceKey: string,
): Promise<CallerCheck> {
  const { data: target } = await supabase
    .from("automations")
    .select("tenant_id")
    .eq("id", requestBody.automationId)
    .maybeSingle();
  const decision = target
    ? await authorizeTenantCaller(
        supabase,
        userClient,
        req.headers.get("Authorization"),
        serviceKey,
        target.tenant_id,
      )
    : ({
        allowed: false,
        status: 403,
        error: "Automation not found",
      } as const);
  if (!decision.allowed) {
    return {
      response: jsonResponse({ error: decision.error }, decision.status),
    };
  }
  return {
    response: null,
    runCaller: automationRunCaller(requestBody, decision.caller),
    resumeAfterStepId: resumeDelayStepId(requestBody, decision.caller),
    isServiceCaller: decision.caller.kind === "service",
  };
}

/**
 * The generic path trusts the body's tenant_id (cooldown, execution log,
 * automation lookup), so a non-service caller must belong to it.
 */
export async function checkTriggerCaller(
  supabase: any,
  req: Request,
  requestBody: any,
  serviceKey: string,
): Promise<CallerCheck> {
  const decision = await authorizeTenantCaller(
    supabase,
    userClient,
    req.headers.get("Authorization"),
    serviceKey,
    requestBody.tenant_id,
  );
  if (!decision.allowed) {
    return {
      response: jsonResponse({ error: decision.error }, decision.status),
    };
  }
  return {
    response: null,
    runCaller: automationRunCaller(requestBody, decision.caller),
    resumeAfterStepId: null,
    isServiceCaller: decision.caller.kind === "service",
  };
}
