// resume-agent-run — apply approval decision, log the outcome on the action trace,
// and re-invoke run-ai-agent-v2 to continue the ReAct loop from the next step.
// AIO-230: run steps only; reviewer gate and claim: ./authorize.ts.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { requireAuth } from "../_shared/security.ts";
import { authorizeRunDecision } from "./authorize.ts";
import { continueAgentRun } from "./continue-run.ts";
import { executeApprovedTool } from "./execute-approved-tool.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const auth = await requireAuth(req);
    if (!auth) {
      return json(401, { error: "unauthorized" });
    }

    const { approval_id, decision, reviewer_id } = await req.json();
    if (
      !approval_id ||
      !decision ||
      !["approved", "rejected"].includes(decision)
    ) {
      return new Response(JSON.stringify({ error: "missing/invalid params" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: approval, error: aErr } = await supabase
      .from("agent_approval_queue")
      .select("*")
      .eq("id", approval_id)
      .single();
    if (aErr || !approval) {
      throw aErr ?? new Error("not found");
    }

    const gate = await authorizeRunDecision(
      supabase,
      auth,
      approval,
      decision,
      reviewer_id,
    );
    if (!gate.ok) {
      return json(gate.status, gate.body);
    }

    const { reviewerId } = gate;

    let executionResult: any = null;

    if (decision === "approved" && approval.tool_name) {
      // Look up the tool handler
      const { data: tool } = await supabase
        .from("agent_tools")
        .select("*")
        .or(`tenant_id.eq.${approval.tenant_id},tenant_id.is.null`)
        .eq("name", approval.tool_name)
        .maybeSingle();

      executionResult = await executeApprovedTool(
        supabase,
        approval,
        tool,
        approval_id,
        reviewerId,
      );
    } else if (decision === "rejected") {
      executionResult = {
        ok: false,
        rejected: true,
        reason: "Rejected by reviewer",
      };
    }

    // Persist the approval decision
    await supabase
      .from("agent_approval_queue")
      .update({
        status:
          decision !== "approved"
            ? "rejected"
            : executionResult?.ok === false
              ? "failed"
              : "executed",
        approved_by: reviewerId,
        approved_at: new Date().toISOString(),
        executed_at: decision === "approved" ? new Date().toISOString() : null,
        execution_result: executionResult,
      })
      .eq("id", approval_id);

    if (approval.run_id) {
      return await continueAgentRun(supabase, approval, executionResult);
    }

    // Log standalone (legacy approval without run)
    await supabase.from("agent_action_log").insert({
      tenant_id: approval.tenant_id,
      agent_id: approval.agent_id,
      action_type: `approval_${decision}`,
      action_details: {
        tool_name: approval.tool_name,
        result: executionResult,
      },
      status: executionResult?.ok === false ? "error" : "success",
    });

    return new Response(JSON.stringify({ ok: true, executionResult }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("[resume-agent-run] error:", e?.message);
    return new Response(JSON.stringify({ error: String(e?.message ?? e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

/** JSON response with this function's CORS headers. */
function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
