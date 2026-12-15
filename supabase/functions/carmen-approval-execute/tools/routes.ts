import { markApprovalFailed } from "../decision.ts";
import { invokeEdgeFn } from "../edge.ts";
import { respond } from "../http.ts";
import { recordOutcome, toolInput, type ApprovalRun } from "../run.ts";

/** Approved tools another edge function runs: the function and its action. */
export const TOOL_TO_FUNCTION: Record<string, { fn: string; action?: string }> =
  {
    fb_create_campaign: { fn: "carmen-fb-tools", action: "create_campaign" },
    fb_create_adset: { fn: "carmen-fb-tools", action: "create_adset" },
    fb_create_ad: { fn: "carmen-fb-tools", action: "create_ad" },
    fb_create_creative_from_media: {
      fn: "carmen-fb-tools",
      action: "create_creative_from_media",
    },
    fb_replace_lead_form: {
      fn: "carmen-fb-tools",
      action: "replace_lead_form",
    },
    fb_update_budget: { fn: "carmen-fb-tools", action: "update_budget" },
    fb_pause: { fn: "carmen-fb-tools", action: "pause" },
    fb_resume: { fn: "carmen-fb-tools", action: "resume" },
    fb_duplicate_ad_variants: {
      fn: "carmen-fb-tools",
      action: "duplicate_ad_variants",
    },
    duplicate_facebook_ad_variants: {
      fn: "carmen-fb-tools",
      action: "duplicate_ad_variants",
    },
    // Legacy Meta tools (same queue gate; mapped to carmen-fb-tools / fb-campaign-control)
    update_facebook_budget: { fn: "carmen-fb-tools", action: "update_budget" },
    gads_pause: { fn: "carmen-google-tools", action: "pause" },
    gads_resume: { fn: "carmen-google-tools", action: "resume" },
    gads_update_budget: { fn: "carmen-google-tools", action: "update_budget" },
  };

/**
 * Carmen tools a coding agent called directly (carmen-tools-mcp): run-ai-agent executes
 * the approved call with the requester's scope and records the outcome on the row.
 */
export async function runDirectTool(run: ApprovalRun): Promise<Response> {
  const { approvalId: approval_id, approvedBy: approved_by } = run;
  const r = await invokeEdgeFn("run-ai-agent", {
    direct_tool: { action: "execute_approved", approval_id, approved_by },
  });
  // run-ai-agent records the outcome; if it never got that far, do not leave
  // the claimed row in 'executing'.
  if (!r.ok) {
    await markApprovalFailed(run.supabase, run.row, r.json);
  }

  return respond(
    { success: r.ok, result: r.json?.result ?? r.json, approval_id },
    r.ok ? 200 : 400,
  );
}

/** Sends the row to the edge function TOOL_TO_FUNCTION names; an unknown tool fails it. */
export async function runRoutedTool(run: ApprovalRun): Promise<Response> {
  const { supabase, row, approvalId } = run;
  const route = TOOL_TO_FUNCTION[row.tool_name ?? ""];
  if (!route) {
    await markApprovalFailed(supabase, row, { error: "unknown_tool" });
    return respond({ error: "unknown_tool", tool_name: row.tool_name }, 400);
  }

  // Normalize legacy update_facebook_budget → carmen-fb-tools entity_id
  const rawInput = toolInput(run);
  const normalizedInput =
    row.tool_name === "update_facebook_budget"
      ? { ...rawInput, entity_id: rawInput.entity_id || rawInput.campaign_id }
      : rawInput;

  // The approval row names the tenant and the action, never the model's
  // tool_input; approval_id makes the tools check its targets (AIO-307).
  const payload = {
    ...normalizedInput,
    tenant_id: row.tenant_id,
    action: route.action,
    confirmed: true,
    approval_id: approvalId,
  };

  const r = await invokeEdgeFn(route.fn, payload);
  return await recordOutcome(run, r.ok, r.json);
}
