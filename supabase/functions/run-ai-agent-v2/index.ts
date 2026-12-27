import { z } from "npm:zod@3.25.76";
import { readRunRequestBody } from "../_shared/agent-runs/run-request.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { getErrorMessage } from "../_shared/errors/error-message.ts";
import type {
  Database,
  TablesInsert,
  TablesUpdate,
} from "../_shared/database.types.ts";
import { corsHeaders, json } from "../_shared/http/cors-json.ts";
import { executeTool } from "./execute-tool.ts";
import { finalizeRun } from "./finalize.ts";
import { callLLM } from "./llm.ts";
import { InvalidModelResponseError } from "./llm-response.ts";
import { loadTools, buildOpenAITools } from "./tools.ts";
import { logStep } from "./log-step.ts";
// run-ai-agent-v2 — explicit ReAct loop with persisted runs, approval gate, reflection.
// New runs: { agent_id, goal, context?, tenant_id, max_steps? }
// Resume: { run_id, tenant_id }  (called by resume-agent-run after approval)
// Who may start or resume a run: ./run-access.ts.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { RuntimeTool, RunRow } from "./rows.ts";
import {
  readToolAction,
  readMcpTool,
  readToolInput,
} from "./tool-contracts.ts";
import type { RunMessage } from "./llm.ts";
import { resolveModelId } from "../_shared/models.ts";
import { requireAuth } from "../_shared/security.ts";
import { internalBrainDenied } from "../_shared/carmen/brain-guard.ts";
import {
  authorizeRunRequest,
  foreignAgentRefusal,
  resumableRun,
} from "./run-access.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  let activeRun: { supabase: DbClient; run: RunRow } | undefined;

  try {
    const auth = await requireAuth(req);
    // No caller: the gate below answers 401 with the request unread.
    const body = auth ? ((await readRunRequestBody(req)) ?? {}) : {};
    const supabase: DbClient = createClient<Database>(
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY,
    );

    const gate = await authorizeRunRequest(supabase, auth, body);
    if (!gate.ok) {
      return json({ error: gate.error }, gate.status);
    }

    let run: RunRow;
    let isResume = false;

    if (body.run_id) {
      // ==== RESUME ====
      isResume = true;
      const parsed = resumeRunSchema.safeParse(body);
      if (!parsed.success) {
        return invalidRunRequest();
      }
      const data = await resumableRun(supabase, parsed.data);
      if (!data) {
        throw new Error("run not found");
      }
      run = data;
      if (
        run.status === "completed" ||
        run.status === "failed" ||
        run.status === "cancelled"
      ) {
        return json({ ok: true, run, note: "run already finished" });
      }
      await supabase
        .from("agent_runs")
        .update({
          status: "running",
          pending_approval_id: null,
        } satisfies TablesUpdate<"agent_runs">)
        .eq("id", run.id);
      run.status = "running";
    } else {
      // ==== NEW ====
      if (!body.agent_id || !body.goal || !body.tenant_id) {
        return json({ error: "missing agent_id/goal/tenant_id" }, 400);
      }
      const reference = runReferenceSchema.safeParse(body);
      if (!reference.success) {
        return invalidRunRequest();
      }

      // Per-user Carmen permissions precede validation of the run's other fields.
      const denied = await internalBrainDenied(supabase, auth, {
        tenantId: reference.data.tenant_id,
        agentId: reference.data.agent_id,
      });
      if (denied) {
        return denied;
      }
      const parsed = startRunSchema.safeParse(body);
      if (!parsed.success) {
        return invalidRunRequest();
      }
      const request = { ...parsed.data, context: body.context };

      const { data, error } = await supabase
        .from("agent_runs")
        .insert({
          tenant_id: request.tenant_id,
          agent_id: request.agent_id,
          user_id: request.user_id ?? null,
          goal: request.goal,
          context: request.context ?? {},
          status: "running",
          max_steps: request.max_steps ?? 12,
          conversation_id: request.conversation_id ?? null,
          trigger_source: request.trigger_source ?? "manual",
          parent_run_id: request.parent_run_id ?? null,
          replay_of_run_id: request.replay_of_run_id ?? null,
        } satisfies TablesInsert<"agent_runs">)
        .select()
        .single();
      if (error) {
        throw error;
      }
      run = data;
    }

    // Load agent + tools
    const { data: agent } = await supabase
      .from("ai_agents")
      .select("*")
      .eq("id", run.agent_id)
      .single();
    if (!agent) {
      throw new Error("agent not found");
    }
    const foreignAgent = await foreignAgentRefusal(supabase, { agent, run });
    if (foreignAgent) {
      return json({ error: foreignAgent }, 403);
    }

    const model = resolveModelId(agent.engine ?? "gemini-3-flash");
    if (!run.model) {
      await supabase
        .from("agent_runs")
        .update({ model } satisfies TablesUpdate<"agent_runs">)
        .eq("id", run.id);
      run.model = model;
    }

    const tools = await loadTools(supabase, run.tenant_id);

    // Load MCP connections (ready) — expose their tools with mcp__<connId>__<toolName> prefix
    const { data: mcpConns } = await supabase
      .from("agent_mcp_connections")
      .select("*")
      .eq("tenant_id", run.tenant_id)
      .eq("state", "ready")
      .or(`agent_id.eq.${run.agent_id},agent_id.is.null`);
    const mcpTools: Array<RuntimeTool> = [];

    for (const c of mcpConns ?? []) {
      const list = Array.isArray(c.available_tools) ? c.available_tools : [];

      for (const rawTool of list) {
        const descriptor = readMcpTool(rawTool);

        if (!descriptor.success) {
          console.warn("[run-ai-agent-v2] skipping malformed MCP descriptor", {
            connectionId: c.id,
          });
          continue;
        }

        const t = descriptor.data;
        mcpTools.push({
          id: `mcp_${c.id}_${t.name}`,
          name: `mcp__${c.id.replace(/-/g, "")}__${t.name}`.slice(0, 64),
          display_name: `${c.name} • ${t.name}`,
          description: t.description ?? `MCP tool from ${c.name}`,
          input_schema: t.inputSchema ?? { type: "object", properties: {} },
          handler_kind: "mcp",
          handler_ref: `${c.id}::${t.name}`,
          requires_approval: false,
          enabled: true,
        });
      }
    }

    const allTools = [...tools, ...mcpTools];
    const toolsByName = new Map(allTools.map((t) => [t.name, t]));
    const openaiTools = buildOpenAITools(allTools);

    const systemPrompt =
      agent.system_prompt ??
      "אתה סוכן AI אוטונומי. עבוד בלולאת ReAct: חשוב על הצעד הבא, השתמש בכלים זמינים, צפה בתוצאות, והמשך עד שתשיג את המטרה. ענה בקצרה ובעברית.";

    const messages: Array<RunMessage> = isResume
      ? await reconstructMessages(supabase, run, systemPrompt)
      : [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `מטרה: ${run.goal}${run.context && Object.keys(run.context).length ? `\nקונטקסט: ${JSON.stringify(run.context)}` : ""}`,
          },
        ];

    let step = run.current_step;
    let totalIn = run.total_tokens_in;
    let totalOut = run.total_tokens_out;

    activeRun = { supabase, run };

    // Run loop
    while (step < run.max_steps) {
      step++;
      const { choice, usage, duration_ms } = await callLLM(
        model,
        messages,
        openaiTools,
      );
      const message = choice?.message;
      const tokens_in = usage.prompt_tokens ?? 0;
      const tokens_out = usage.completion_tokens ?? 0;
      totalIn += tokens_in;
      totalOut += tokens_out;

      const toolCalls = message?.tool_calls ?? [];

      if (!toolCalls.length) {
        // Final answer
        const finalAnswer = message?.content ?? "";
        await logStep(supabase, run, step, "final", {
          thought: finalAnswer,
          tokens_in,
          tokens_out,
          duration_ms,
          status: "success",
        });
        await supabase
          .from("agent_runs")
          .update({
            current_step: step,
            total_tokens_in: totalIn,
            total_tokens_out: totalOut,
          } satisfies TablesUpdate<"agent_runs">)
          .eq("id", run.id);

        await finalizeRun(supabase, run, finalAnswer, "completed");
        return json({
          ok: true,
          run_id: run.id,
          status: "completed",
          final_answer: finalAnswer,
        });
      }

      // Handle first tool call (sequential — simpler & checkpoint-friendly)
      const call = toolCalls[0];
      const toolName = call.function?.name;
      const toolInput = readToolInput(call.function?.arguments);
      const tool =
        typeof toolName === "string" ? toolsByName.get(toolName) : undefined;

      // Append assistant message + tool call to messages
      messages.push({
        role: "assistant",
        content: message?.content ?? null,
        tool_calls: toolCalls,
      });

      if (!tool) {
        const obs = { ok: false, error: `Unknown tool: ${toolName}` };
        await logStep(supabase, run, step, "tool", {
          thought: message?.content ?? undefined,
          tool_name: toolName,
          tool_input: toolInput,
          observation: obs,
          status: "error",
          tokens_in,
          tokens_out,
          duration_ms,
        });
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify(obs),
        });
        continue;
      }

      // Approval gate
      if (tool.requires_approval) {
        const { data: approval } = await supabase
          .from("agent_approval_queue")
          .insert({
            tenant_id: run.tenant_id,
            agent_id: run.agent_id,
            run_id: run.id,
            action_type: "tool_call",
            title: `אישור לפעולה: ${tool.display_name ?? tool.name}`,
            description: tool.description,
            tool_name: tool.name,
            tool_input: toolInput,
            status: "pending",
          } satisfies TablesInsert<"agent_approval_queue">)
          .select()
          .single();

        await logStep(supabase, run, step, "approval_pending", {
          thought: message?.content ?? undefined,
          tool_name: toolName,
          tool_input: toolInput,
          observation: { approval_id: approval?.id },
          status: "pending",
          tokens_in,
          tokens_out,
          duration_ms,
        });

        await supabase
          .from("agent_runs")
          .update({
            status: "waiting_approval",
            current_step: step,
            pending_approval_id: approval?.id ?? null,
            total_tokens_in: totalIn,
            total_tokens_out: totalOut,
          } satisfies TablesUpdate<"agent_runs">)
          .eq("id", run.id);

        return json({
          ok: true,
          run_id: run.id,
          status: "waiting_approval",
          approval_id: approval?.id,
          tool_name: toolName,
        });
      }

      // Execute tool
      let observation: TablesInsert<"agent_action_log">["observation"];
      let status: "success" | "error" = "success";
      try {
        observation = await executeTool(
          supabase,
          tool,
          toolInput,
          run,
          (connectionId) => loadMcpConnection(supabase, connectionId),
        );
      } catch (e) {
        observation = { ok: false, error: getErrorMessage(e) };
        status = "error";
      }

      await logStep(supabase, run, step, "tool", {
        thought: message?.content ?? undefined,
        tool_name: toolName,
        tool_input: toolInput,
        observation,
        status,
        tokens_in,
        tokens_out,
        duration_ms,
      });

      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(observation),
      });

      await supabase
        .from("agent_runs")
        .update({
          current_step: step,
          total_tokens_in: totalIn,
          total_tokens_out: totalOut,
        } satisfies TablesUpdate<"agent_runs">)
        .eq("id", run.id);
    }

    // Max steps reached
    await finalizeRun(
      supabase,
      run,
      "הגעתי למספר הצעדים המקסימלי ללא תשובה סופית.",
      "failed",
      "max_steps_reached",
    );
    return json({
      ok: false,
      run_id: run.id,
      status: "failed",
      error: "max_steps_reached",
    });
  } catch (e) {
    const message = getErrorMessage(e);
    console.error("[run-ai-agent-v2] error:", message);

    if (e instanceof InvalidModelResponseError && activeRun) {
      const { supabase, run } = activeRun;
      const { error } = await supabase
        .from("agent_runs")
        .update({
          status: "failed",
          error_message: message,
          completed_at: new Date().toISOString(),
        } satisfies TablesUpdate<"agent_runs">)
        .eq("id", run.id)
        .eq("tenant_id", run.tenant_id)
        .eq("status", "running");

      if (error) {
        console.error(
          "[run-ai-agent-v2] could not persist rejected run:",
          getErrorMessage(error),
        );
      }
    }

    return json({ error: message }, 500);
  }
});

/** Rebuild model messages from persisted tool actions and observations. */
async function reconstructMessages(
  supabase: DbClient,
  run: RunRow,
  systemPrompt: string,
) {
  const messages: Array<RunMessage> = [
    { role: "system", content: systemPrompt },
    { role: "user", content: run.goal },
  ];
  const { data: log } = await supabase
    .from("agent_action_log")
    .select("step_index, step_kind, thought, action_details, observation")
    .eq("run_id", run.id)
    .order("step_index", { ascending: true });

  for (const row of log ?? []) {
    if (row.step_kind === "tool") {
      const action = readToolAction(row.action_details);

      if (!action) {
        console.warn("[run-ai-agent-v2] skipping malformed saved tool action", {
          runId: run.id,
          step: row.step_index,
        });
        continue;
      }

      const toolName = action?.tool_name;
      const toolInput = action?.tool_input ?? {};
      const callId = `call_${row.step_index}`;
      messages.push({
        role: "assistant",
        content: row.thought || null,
        tool_calls: [
          {
            id: callId,
            type: "function",
            function: { name: toolName, arguments: JSON.stringify(toolInput) },
          },
        ],
      });
      if (row.observation != null) {
        messages.push({
          role: "tool",
          tool_call_id: callId,
          content:
            typeof row.observation === "string"
              ? row.observation
              : JSON.stringify(row.observation),
        });
      }
    }
  }
  return messages;
}

/** Load the selected MCP connection through the run's existing authorized client. */
async function loadMcpConnection(supabase: DbClient, connectionId: string) {
  const { data } = await supabase
    .from("agent_mcp_connections")
    .select("*")
    .eq("id", connectionId)
    .single();

  return data;
}

const startRunSchema = z.object({
  agent_id: z.string().uuid(),
  tenant_id: z.string().uuid(),
  goal: z.string(),
  user_id: z.string().uuid().nullish(),
  max_steps: z.number().nullish(),
  conversation_id: z.string().uuid().nullish(),
  trigger_source: z.string().nullish(),
  parent_run_id: z.string().uuid().nullish(),
  replay_of_run_id: z.string().uuid().nullish(),
});

const runReferenceSchema = startRunSchema.pick({
  agent_id: true,
  tenant_id: true,
});

const resumeRunSchema = z.object({
  run_id: z.string().uuid(),
  tenant_id: z.string().uuid(),
});

/** Reject malformed consumed fields before any persistence, without logging their values. */
function invalidRunRequest(): Response {
  console.warn("[run-ai-agent-v2] rejected malformed run fields");
  return json({ error: "Invalid run request" }, 400);
}
