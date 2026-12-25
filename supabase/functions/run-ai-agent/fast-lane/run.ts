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
import { answerFast, type FastTarget } from "./answer.ts";
import { fastLaneInstructions } from "./instructions.ts";
import { saveConversationTurn } from "../run/save-conversation-turn.ts";
import { estimateLLMCostUSD } from "../llm/cost.ts";
import { corsHeaders } from "../runtime.ts";

/** What the chat shows while the full brain takes a turn the fast model handed over. */
export const ON_IT = "רגע, אני על זה.\n\n";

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
        loadOrgBrief(supabase, turn.tenantId, new Date(), scope),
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

  const instructions = fastLaneInstructions({
    agentName: speaker?.persona.displayName ?? turn.agentName,
    addressLine: speaker
      ? addressLine + personaPromptSection(speaker)
      : addressLine,
    brief,
    sharedMemory: sharedMemoryPromptSection(sharedMemory),
    now: new Date(),
  });
  let target = targets[0];
  let answer = await askFast(target, instructions, turn, emit);
  // A model that refused the call (no credit, bad key) before showing anything gives way to the next.
  for (const next of targets.slice(1)) {
    if (!(
      answer.kind === "escalate" &&
      !answer.shown &&
      answer.reason.startsWith("http_")
    )) {
      break;
    }
    console.warn(
      `[AGENT] fast lane ${target.label} failed (${answer.reason}), trying ${next.label}`,
    );
    target = next;
    answer = await askFast(target, instructions, turn, emit);
  }
  const durationMs = Date.now() - startedAt;

  if (answer.kind === "escalate") {
    console.log(
      `[AGENT] fast lane handed over (${answer.reason}) after ${durationMs}ms`,
    );

    // Words it already showed stay; the full answer starts on its own paragraph. A hand-over
    // with nothing shown yet says she is on it, so the chat flows on as one conversation.
    if (answer.shown) {
      emit?.({ type: "token", content: "\n\n" });
    } else if (answer.reason === "handed_over") {
      emit?.({ type: "token", content: ON_IT });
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

function askFast(
  target: FastTarget,
  instructions: string,
  turn: FastLaneRequest,
  emit: Emit,
) {
  return answerFast({
    target,
    instructions,
    history: turn.history,
    message: turn.message,
    onText: (content) => emit?.({ type: "token", content }),
  });
}
