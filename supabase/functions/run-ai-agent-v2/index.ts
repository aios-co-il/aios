import { corsHeaders, jsonResponse } from "./response.ts";
import { finalizeRun } from "./finalize.ts";
import { callLLM } from "./llm.ts";
import { loadTools, buildOpenAITools } from "./tools.ts";
import { logStep } from "./log-step.ts";
// run-ai-agent-v2 — explicit ReAct loop with persisted runs, approval gate, reflection.
// New runs: { agent_id, goal, context?, tenant_id, max_steps? }
// Resume: { run_id, tenant_id }  (called by resume-agent-run after approval)
// Who may start or resume a run: ./run-access.ts (AIO-661).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { Database, Json } from "../_shared/database.types.ts";
import { errorMessage } from "../_shared/agent-runtime/error-message.ts";
import type { ToolRow, RunRow } from "./rows.ts";
import { runtimePayloadSchema } from "../_shared/agent-runtime/payload.ts";
import {
  readToolAction,
  readMcpOAuth,
  readMcpResult,
  readMcpTool,
} from "./tool-contracts.ts";
import type { RunMessage } from "./contracts.ts";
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

  try {
    const auth = await requireAuth(req);
    // No caller: the gate below answers 401 with the request unread.
    const body = auth ? await req.json() : {};
    const supabase = createClient<Database>(
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY,
    );

    const gate = await authorizeRunRequest(supabase, auth, body);
    if (!gate.ok) {
      return jsonResponse({ error: gate.error }, gate.status);
    }

    let run: RunRow;
    let isResume = false;

    if (body.run_id) {
      // ==== RESUME ====
      isResume = true;
      const data = await resumableRun(supabase, body);
      if (!data) {
        throw new Error("run not found");
      }
      run = data;
      if (
        run.status === "completed" ||
        run.status === "failed" ||
        run.status === "cancelled"
      ) {
        return jsonResponse({ ok: true, run, note: "run already finished" });
      }
      await supabase
        .from("agent_runs")
        .update({ status: "running", pending_approval_id: null })
        .eq("id", run.id);
      run.status = "running";
    } else {
      // ==== NEW ====
      if (!body.agent_id || !body.goal || !body.tenant_id) {
        return jsonResponse({ error: "missing agent_id/goal/tenant_id" }, 400);
      }
      // Per-user Carmen permissions for a signed-in caller starting a run.
      const denied = await internalBrainDenied(supabase, auth, {
        tenantId: body.tenant_id,
        agentId: body.agent_id,
      });
      if (denied) {
        return denied;
      }
      const { data, error } = await supabase
        .from("agent_runs")
        .insert({
          tenant_id: body.tenant_id,
          agent_id: body.agent_id,
          user_id: body.user_id ?? null,
          goal: body.goal,
          context: body.context ?? {},
          status: "running",
          max_steps: body.max_steps ?? 12,
          conversation_id: body.conversation_id ?? null,
          trigger_source: body.trigger_source ?? "manual",
          parent_run_id: body.parent_run_id ?? null,
          replay_of_run_id: body.replay_of_run_id ?? null,
        })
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
      return jsonResponse({ error: foreignAgent }, 403);
    }

    const model = resolveModelId(agent.engine ?? "gemini-3-flash");
    if (!run.model) {
      await supabase.from("agent_runs").update({ model }).eq("id", run.id);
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
    const mcpTools: Array<ToolRow> = [];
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
          })
          .eq("id", run.id);

        await finalizeRun(supabase, run, finalAnswer, "completed");
        return jsonResponse({
          ok: true,
          run_id: run.id,
          status: "completed",
          final_answer: finalAnswer,
        });
      }

      // Handle first tool call (sequential — simpler & checkpoint-friendly)
      const call = toolCalls[0];
      const toolName = call.function?.name;
      let toolInput: Json = {};
      try {
        toolInput = JSON.parse(call.function?.arguments || "{}");
      } catch {
        // Keep the empty tool-input default when arguments are not valid JSON.
      }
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
          })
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
          })
          .eq("id", run.id);

        return jsonResponse({
          ok: true,
          run_id: run.id,
          status: "waiting_approval",
          approval_id: approval?.id,
          tool_name: toolName,
        });
      }

      // Execute tool
      let observation: Json;
      let status: "success" | "error" = "success";
      try {
        observation = await executeTool(supabase, tool, toolInput, run);
      } catch (e) {
        observation = { ok: false, error: String(errorMessage(e)) };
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
        })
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
    return jsonResponse({
      ok: false,
      run_id: run.id,
      status: "failed",
      error: "max_steps_reached",
    });
  } catch (e) {
    console.error("[run-ai-agent-v2] error:", errorMessage(e));
    return jsonResponse({ error: String(errorMessage(e)) }, 500);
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

/** Dispatch a registered tool through edge, MCP or internal execution. */
async function executeTool(
  supabase: DbClient,
  tool: ToolRow,
  input: Json,
  run: RunRow,
): Promise<Json> {
  if (tool.handler_kind === "edge" && tool.handler_ref) {
    const { data, error } = await supabase.functions.invoke(tool.handler_ref, {
      body: {
        ...(input && typeof input === "object" && !Array.isArray(input)
          ? input
          : {}),
        _run_id: run.id,
        _tenant_id: run.tenant_id,
        _agent_id: run.agent_id,
      },
    });
    if (error) {
      throw error;
    }
    return data ?? { ok: true };
  }
  if (tool.handler_kind === "mcp" && tool.handler_ref) {
    const [connId, toolName] = tool.handler_ref.split("::");
    const { data: conn } = await supabase
      .from("agent_mcp_connections")
      .select("*")
      .eq("id", connId)
      .single();
    if (!conn) {
      return { ok: false, error: "mcp connection missing" };
    }
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    const bearer = readMcpOAuth(conn.oauth_tokens).bearer;
    if (bearer) {
      headers["Authorization"] = `Bearer ${bearer}`;
    }
    const resp = await fetch(conn.url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: Date.now(),
        method: "tools/call",
        params: { name: toolName, arguments: input },
      }),
    });
    const text = await resp.text();
    if (!resp.ok) {
      return { ok: false, error: `MCP ${resp.status}: ${text.slice(0, 300)}` };
    }
    try {
      const ct = resp.headers.get("content-type") ?? "";
      let parsed: Json;
      if (ct.includes("text/event-stream")) {
        const m = text.match(/data:\s*(\{[^\n]+\})/);
        parsed = m
          ? runtimePayloadSchema.parse(JSON.parse(m[1]))
          : { result: text };
      } else {
        parsed = runtimePayloadSchema.parse(JSON.parse(text));
      }
      return readMcpResult(parsed);
    } catch {
      console.warn("[run-ai-agent-v2] using raw unreadable MCP response");
      return { ok: true, raw: text.slice(0, 500) };
    }
  }
  if (tool.handler_kind === "internal") {
    return {
      ok: true,
      note: `internal tool ${tool.name} — no executor configured`,
    };
  }
  return { ok: false, error: `Unsupported handler_kind: ${tool.handler_kind}` };
}
