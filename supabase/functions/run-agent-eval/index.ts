// run-agent-eval — runs an eval dataset against an agent and scores results via LLM judge.
// Body: { eval_id, tenant_id, user_id? }
// Who may run an eval, and in which tenant: ../_shared/agent-runs/run-request.ts (AIO-661).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { openRunRequest } from "../_shared/agent-runs/run-request.ts";
import { readEvalCase } from "./eval-case.ts";
import { judge } from "./judge.ts";
import type { EvalCaseResult } from "./eval-case.ts";
import { requireAuth } from "../_shared/security.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function jsonResponse(body: any, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const opened = await openRunRequest(req, supabase, requireAuth, {
      field: "eval_id",
    });
    if (!opened.ok) {
      return jsonResponse({ error: opened.error }, opened.status);
    }
    const { tenantId: tenant_id, sourceId: eval_id, userId } = opened;

    const { data: evalRow, error: evalError } = await supabase
      .from("agent_evals")
      .select("*")
      .eq("id", eval_id)
      .eq("tenant_id", tenant_id)
      .maybeSingle();
    if (evalError) {
      throw new Error(`agent_evals lookup failed: ${evalError.message}`);
    }
    if (!evalRow) {
      return jsonResponse({ error: "eval not found" }, 404);
    }

    let dataset: Array<ReturnType<typeof readEvalCase>>;
    try {
      dataset = (Array.isArray(evalRow.dataset) ? evalRow.dataset : []).map(
        readEvalCase,
      );
    } catch (error) {
      console.warn("[run-agent-eval] invalid dataset", error);
      return jsonResponse({ error: "Invalid evaluation dataset" }, 400);
    }
    const threshold = evalRow.pass_threshold ?? 70;

    const { data: evalRun } = await supabase
      .from("agent_eval_runs")
      .insert({
        tenant_id,
        eval_id,
        agent_id: evalRow.agent_id,
        status: "running",
        total_cases: dataset.length,
      })
      .select()
      .single();

    const results: Array<EvalCaseResult> = [];
    let totalScore = 0;
    let passed = 0;

    for (const { input, expected } of dataset) {
      try {
        const { data: invokeData } = await supabase.functions.invoke(
          "run-ai-agent-v2",
          {
            body: {
              agent_id: evalRow.agent_id,
              goal: input,
              tenant_id,
              user_id: userId,
              trigger_source: "eval",
              max_steps: 6,
            },
          },
        );
        const actual = invokeData?.final_answer ?? "";
        const { score, reasoning } = await judge(input, expected, actual);
        const pass = score >= threshold;
        if (pass) {
          passed++;
        }
        totalScore += score;
        results.push({
          input,
          expected,
          actual,
          score,
          reasoning,
          passed: pass,
          run_id: invokeData?.run_id,
        });
      } catch (e: any) {
        results.push({
          input,
          expected,
          actual: null,
          score: 0,
          reasoning: String(e?.message ?? e),
          passed: false,
        });
      }
    }

    const avg = dataset.length ? totalScore / dataset.length : 0;
    await supabase
      .from("agent_eval_runs")
      .update({
        status: "completed",
        passed_cases: passed,
        avg_score: avg.toFixed(2),
        results,
        completed_at: new Date().toISOString(),
      })
      .eq("id", evalRun!.id);

    return jsonResponse({
      ok: true,
      eval_run_id: evalRun!.id,
      passed,
      total: dataset.length,
      avg_score: avg,
    });
  } catch (e: any) {
    console.error("[run-agent-eval]", e?.message);
    return jsonResponse({ error: String(e?.message ?? e) }, 500);
  }
});
