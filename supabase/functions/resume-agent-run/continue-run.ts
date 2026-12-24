import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** Attach the approval outcome to the run log and resume run-ai-agent-v2. */
export async function continueAgentRun(
  supabase: SupabaseClient,
  approval: { run_id: string; tenant_id: string },
  executionResult: unknown,
) {
  const { data: pendingLog } = await supabase
    .from("agent_action_log")
    .select("id, step_index")
    .eq("tenant_id", approval.tenant_id)
    .eq("run_id", approval.run_id)
    .eq("step_kind", "approval_pending")
    .order("step_index", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (pendingLog) {
    await supabase
      .from("agent_action_log")
      .update({
        step_kind: "tool",
        observation: executionResult,
        status:
          (executionResult as { ok?: boolean })?.ok === false
            ? "error"
            : "success",
        action_type: "tool",
      })
      .eq("id", pendingLog.id)
      .eq("tenant_id", approval.tenant_id);
  }

  const { data: continueResult, error: contErr } =
    await supabase.functions.invoke("run-ai-agent-v2", {
      body: { run_id: approval.run_id, tenant_id: approval.tenant_id },
    });
  if (contErr) {
    await supabase
      .from("agent_runs")
      .update({
        status: "failed",
        error_message: `resume failed: ${contErr.message}`,
      })
      .eq("id", approval.run_id)
      .eq("tenant_id", approval.tenant_id);
  }

  return new Response(
    JSON.stringify({
      ok: true,
      executionResult,
      continued: continueResult,
    }),
    {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
}
