import type { FastLaneRequest } from "./request.ts";
import { loadPersonaSpeaker } from "../../_shared/carmen/persona-speaker.ts";
import { personaPromptSection } from "../../_shared/carmen/persona-prompt.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Emit } from "../run/emit.ts";
import { fastLaneTargets } from "./target.ts";
import { fastLaneBriefScope } from "./scope.ts";
import { loadOrgBrief } from "../../_shared/carmen/org-brief/brief.ts";
import {
  loadSharedMemory,
  sharedMemoryPromptSection,
} from "../../_shared/carmen/shared-memory.ts";
import { callerAddressLine } from "../../_shared/carmen/user-address.ts";
import { askInOrder, handOverWords } from "./ask.ts";
import { fastLaneInstructions } from "./instructions.ts";
import { keptKindOf } from "./kept-kinds.ts";
import { saveConversationTurn } from "../run/save-conversation-turn.ts";
import { estimateLLMCostUSD } from "../llm/cost.ts";
import { corsHeaders } from "../runtime.ts";

/**
 * Lets a quick model answer the turn (fast-lane/). Returns the run's response when it answered,
 * or null when it handed the turn over, failed or has no model, so the full brain runs.
 */
export async function tryFastLane(
  supabase: DbClient,
  emit: Emit,
  turn: FastLaneRequest,
): Promise<Response | null> {
  const startedAt = Date.now();
  const [targets, brief, addressLine, speaker, sharedMemory] =
    await Promise.all([
      fastLaneTargets(supabase, turn.tenantId, turn.openRouter),
      fastLaneBriefScope(supabase, turn.caller).then((scope) =>
        loadOrgBrief(supabase, turn.tenantId, new Date(), scope, {
          userId: turn.caller.userId,
        }),
      ),
      callerAddressLine(supabase, turn.userId, turn.callerName),
      loadPersonaSpeaker(supabase, turn.tenantId, turn.personaSource),
      turn.sharedMemoryUserId
        ? loadSharedMemory(supabase, turn.tenantId, turn.sharedMemoryUserId)
        : Promise.resolve([]),
    ]);

  if (!targets.length) {
    console.warn("[AGENT] fast lane has no model to run on");
    return null;
  }

  const rules = fastLaneInstructions({
    agentName: speaker?.persona.displayName ?? turn.agentName,
    addressLine: speaker
      ? addressLine + personaPromptSection(speaker)
      : addressLine,
    brief,
    sharedMemory: sharedMemoryPromptSection(sharedMemory),
    keep: turn.keep?.kinds,
    now: new Date(),
  });
  const instructions = rules + turn.phoneDone;
  const { target, answer } = await askInOrder(
    targets,
    instructions,
    turn,
    emit,
  );
  const durationMs = Date.now() - startedAt;

  if (answer.kind === "escalate") {
    console.log(
      `[AGENT] fast lane handed over (${answer.reason}) after ${durationMs}ms`,
    );

    const kept = keptKindOf(answer.reason);

    if (kept) {
      turn.keep?.onKept(kept);
    }

    const words = handOverWords(answer, turn.beforeClaude);
    if (words) {
      emit?.({ type: "token", content: words });
    }

    return null;
  }

  console.log(
    `[AGENT] fast lane answered in ${durationMs}ms (${target.label})`,
  );

  if (turn.conversationId && turn.userId) {
    await saveConversationTurn(supabase, {
      ...turn,
      userId: turn.userId,
      conversationId: turn.conversationId,
      answer: answer.text,
    });
  }

  const tokensIn = answer.usage?.prompt_tokens ?? 0;
  const tokensOut = answer.usage?.completion_tokens ?? 0;
  const { error } = await supabase.from("agent_action_log").insert({
    tenant_id: turn.tenantId,
    agent_id: turn.agentId,
    action_type: "agent_turn",
    status: "success",
    action_details: {
      surface: turn.surface,
      fast_lane: true,
      command_preview: turn.message.slice(0, 240),
      tools_used: [],
      tool_count: 0,
      output_preview: answer.text.slice(0, 600),
    },
    user_id: turn.userId,
    tool_calls: 0,
    model: target.label,
    duration_ms: durationMs,
    tokens_in: tokensIn || null,
    tokens_out: tokensOut || null,
    cost_usd: estimateLLMCostUSD(target.label, tokensIn, tokensOut),
  });

  if (error) {
    console.error("[AGENT] action_log insert failed:", error.message);
  }

  return new Response(
    JSON.stringify({
      success: true,
      output: answer.text,
      agent_name: turn.agentName,
      model: target.label,
      execution_time_ms: durationMs,
      tools_used: [],
      tool_log: [],
      conversation_id: turn.conversationId,
    }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
}
