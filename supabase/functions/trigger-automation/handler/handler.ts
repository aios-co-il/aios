import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { greetNewLead } from "../greet-new-lead.ts";
import { enrichLeadPayloadData } from "../lead-payload.ts";
import { findAutomations } from "../matching/find-automations.ts";
import { runAutomation } from "../run/run-automation.ts";
import { checkDirectRunCaller, checkTriggerCaller } from "./caller-auth.ts";
import { corsHeaders, jsonResponse } from "./http.ts";
import { routeNotification } from "./notification-routes.ts";
import { recordExecution } from "./record-execution.ts";
import { executionContext, guardResponse } from "./safety-guards.ts";

/**
 * Runs the automations a request triggers: one automation by id (tests,
 * enrolling leads, reruns, delay resumes) or every automation of the tenant
 * that matches the event, after the caller, notification and safety checks.
 */
async function triggerAutomations(req: Request): Promise<Response> {
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, supabaseKey);
  const requestBody = await req.json();

  // Who this run acts for, from the caller the auth check proved (AIO-241):
  // the signed-in user who started it, or the sender a WhatsApp provider
  // webhook relayed. Any other run (lead intake, flow webhooks, cron) acts
  // for no one, so Carmen never takes an identity from outside data.
  let caller = requestBody?.automationId
    ? await checkDirectRunCaller(supabase, req, requestBody, supabaseKey)
    : null;
  if (caller?.response) {
    return caller.response;
  }

  // Backward-compat alias: old name → new name
  if (requestBody.trigger_type === "ad_account_billing_issue") {
    requestBody.trigger_type = "ad_account_blocked";
  }
  const notified = await routeNotification(supabase, requestBody, req);
  if (notified) {
    return notified;
  }
  if (!requestBody.automationId) {
    caller = await checkTriggerCaller(supabase, req, requestBody, supabaseKey);
    if (caller.response) {
      return caller.response;
    }
  }

  const executionStartTime = Date.now();
  const execution = executionContext(requestBody);
  const refused = guardResponse(execution);
  if (refused) {
    return refused;
  }

  const resumeAfterStepId = caller?.resumeAfterStepId ?? null;
  const matched = await findAutomations(
    supabase,
    requestBody,
    resumeAfterStepId,
  );
  if (matched.echo) {
    return jsonResponse({ success: true, skipped: "carmen_echo" }, 200);
  }
  const { automations, tenantId } = matched;
  const payloadData = await enrichLeadPayloadData(
    supabase,
    matched.payloadData || {},
    tenantId,
  );
  const context = {
    supabase,
    requestBody,
    payloadData,
    tenantId,
    runCaller: caller?.runCaller ?? null,
    resumeAfterStepId,
    executionStartTime,
    execution,
  };
  const [results] = await Promise.all([
    Promise.allSettled(
      (automations || []).map((automation) =>
        runAutomation(context, automation),
      ),
    ),
    greetNewLead(
      supabase,
      requestBody,
      tenantId,
      caller?.isServiceCaller ?? false,
    ),
  ]);
  await recordExecution(
    supabase,
    requestBody,
    tenantId,
    execution,
    executionStartTime,
    results,
  );
  return jsonResponse({
    success: true,
    results: results.map((r) =>
      r.status === "fulfilled" ? r.value : { error: r.reason },
    ),
    executed: results.length,
  });
}

/** trigger-automation's request handler: CORS, then the run; errors answer 400. */
export async function handleTriggerAutomation(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    return await triggerAutomations(req);
  } catch (error) {
    console.error("Error in trigger-automation:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return jsonResponse({ error: errorMessage }, 400);
  }
}
