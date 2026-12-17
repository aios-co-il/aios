// run-agent-supervisor — routes a goal to one or more sub-agents and aggregates results.
// Body: { supervisor_agent_id, goal, context?, tenant_id, user_id? }
// Who may run a supervisor, and in which tenant: ../_shared/agent-runs/run-request.ts (AIO-661).
import { errorMessage } from "../_shared/error-message.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../_shared/database.types.ts";
import { toolPayloadSchema } from "../_shared/tool-wire-value.ts";
import { openRunRequest } from "../_shared/agent-runs/run-request.ts";
import { route } from "./route.ts";
import { requireAuth } from "../_shared/security.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function jsonResponse(body: unknown, status = 200) {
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
    const supabase = createClient<Database>(
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY,
    );
    const opened = await openRunRequest(req, supabase, requireAuth, {
      field: "supervisor_agent_id",
      isAgent: true,
    });
    if (!opened.ok) {
      return jsonResponse({ error: opened.error }, opened.status);
    }
    const { tenantId: tenant_id, userId } = opened;
    const supervisor_agent_id = opened.sourceId;
    const { goal, context } = opened.body;
    if (!goal || typeof goal !== "string") {
      return jsonResponse({ error: "missing goal" }, 400);
    }

    const { data: supervisor, error: supervisorError } = await supabase
      .from("ai_agents")
      .select("*")
      .eq("id", supervisor_agent_id)
      .eq("tenant_id", tenant_id)
      .maybeSingle();
    if (supervisorError) {
      throw new Error(`ai_agents lookup failed: ${supervisorError.message}`);
    }
    if (!supervisor) {
      return jsonResponse({ error: "supervisor agent not found" }, 404);
    }

    const { data: links, error: linksError } = await supabase
      .from("agent_supervisors")
      .select(
        "*, child:ai_agents!agent_supervisors_child_agent_id_fkey(id, name, talent, system_prompt, tenant_id)",
      )
      .eq("supervisor_agent_id", supervisor_agent_id)
      .eq("tenant_id", tenant_id)
      .eq("enabled", true)
      .order("priority", { ascending: false });
    if (linksError) {
      throw new Error(`agent_supervisors lookup failed: ${linksError.message}`);
    }
    // A link can name any agent id; only this tenant's agents are delegated to.
    const children = (links ?? []).filter(
      (link) => link.child?.tenant_id === tenant_id,
    );

    if (!children.length) {
      return jsonResponse(
        { error: "no enabled child agents configured for this supervisor" },
        400,
      );
    }

    // Create parent run
    const { data: parentRun, error: parentErr } = await supabase
      .from("agent_runs")
      .insert({
        tenant_id,
        agent_id: supervisor_agent_id,
        user_id: userId,
        goal,
        context: toolPayloadSchema.parse(context ?? {}),
        status: "running",
        max_steps: 1,
        trigger_source: "supervisor",
      })
      .select()
      .single();
    if (parentErr) {
      throw parentErr;
    }

    const delegations = await route(supervisor, children, goal, context);

    if (!delegations.length) {
      await supabase
        .from("agent_runs")
        .update({
          status: "failed",
          error_message: "router returned no delegations",
          completed_at: new Date().toISOString(),
        })
        .eq("id", parentRun.id);
      return jsonResponse({ ok: false, error: "no delegation chosen" }, 200);
    }

    // Invoke children in parallel
    const childResults = await Promise.all(
      delegations.map(async (d) => {
        const validChild = children.find(
          (c) => c.child_agent_id === d.agent_id,
        );
        if (!validChild) {
          return { agent_id: d.agent_id, error: "child not authorized" };
        }
        try {
          const { data, error } = await supabase.functions.invoke(
            "run-ai-agent-v2",
            {
              body: {
                agent_id: d.agent_id,
                goal: d.sub_goal ?? goal,
                context: toolPayloadSchema.parse(context ?? {}),
                tenant_id,
                user_id: userId,
                parent_run_id: parentRun.id,
                trigger_source: "supervisor_delegated",
              },
            },
          );
          if (error) {
            throw error;
          }
          return { agent_id: d.agent_id, ...data };
        } catch (e) {
          return { agent_id: d.agent_id, error: String(errorMessage(e)) };
        }
      }),
    );

    await supabase
      .from("agent_runs")
      .update({
        status: "completed",
        final_answer: JSON.stringify(childResults).slice(0, 4000),
        completed_at: new Date().toISOString(),
      })
      .eq("id", parentRun.id);

    return jsonResponse({
      ok: true,
      parent_run_id: parentRun.id,
      delegations: childResults,
    });
  } catch (e) {
    console.error("[run-agent-supervisor]", errorMessage(e));
    return jsonResponse({ error: String(errorMessage(e) ?? e) }, 500);
  }
});
