import {
  readConversationTurns,
  replyKeyOf,
  turnsBeforeMessage,
} from "./conversation-history.ts";
import { openRunDeviceTurn } from "./open-run-device-turn.ts";
import { asksForPictures } from "../attachments/turn-pictures.ts";
import { deviceRequestOf } from "../device-turn/request.ts";
import type { RunState } from "./state.ts";
import { phoneDoneNote } from "../phone-turn/done-note.ts";
import { nameChatTopicLater } from "../../_shared/carmen/chat-topic.ts";
import { fastLaneFits } from "../fast-lane/eligibility.ts";
import { isGroupChat } from "../finding-draft/reply.ts";
import { chatTurns } from "../fast-lane/answer.ts";

/** Resolves conversation, emits its ID, parses attachments, then starts the fast lane. */
export async function loadRunConversation(run: RunState) {
  await loadOrCreateConversation(run);
  const reply = await openRunDeviceTurn(run);
  if (reply) {
    return reply;
  }

  startConversationFastLane(run);
}

/** Loads or creates the scoped conversation, then emits its ID. */
async function loadOrCreateConversation(run: RunState): Promise<void> {
  run.serverConversationId = null;
  run.turnStartedAt = new Date().toISOString();
  run.appChatTurn =
    run.input.request.authKind === "user" &&
    (run.input.surface === "internal_chat" || run.input.surface === "aios");
  run.serverConversationHistory = [];

  if (
    ["internal_chat", "aios", "grok_bot"].includes(run.input.surface) &&
    run.callerUserId &&
    !run.automationRun
  ) {
    if (run.conversation_id) {
      const { data: existingConversation } = await run.supabase
        .from("ai_conversations")
        .select("id, messages")
        .eq("id", run.conversation_id)
        .eq("user_id", run.callerUserId)
        .eq("tenant_id", run.resolvedTenantId)
        .maybeSingle()
        .returns<{ id: string; messages: unknown }>();

      if (existingConversation) {
        run.serverConversationId = existingConversation.id;
        const stored = turnsBeforeMessage(run, existingConversation.messages);
        run.storedConversationHistory = stored;
        run.serverConversationHistory = stored.slice(-24);
      }
    }

    if (
      !run.serverConversationId &&
      !deviceRequestOf(run.input.bodyJson).continuation
    ) {
      const clientHistory = readConversationTurns(
        run.conversation_history,
      ).slice(-24);
      const { data: createdConversation } = await run.supabase
        .from("ai_conversations")
        .insert({
          user_id: run.callerUserId,
          tenant_id: run.resolvedTenantId,
          title: String(run.command_text).slice(0, 60),
          messages: clientHistory,
        })
        .select("id")
        .single();

      if (createdConversation?.id) {
        run.serverConversationId = createdConversation.id;
        run.serverConversationHistory = clientHistory;
        nameChatTopicLater(run.supabase, {
          tenantId: run.resolvedTenantId,
          conversationId: createdConversation.id,
          firstMessage: String(run.command_text),
          provisional: String(run.command_text).slice(0, 60),
        });
      }
    }

    if (run.serverConversationId && run.input.emit) {
      run.input.emit({ type: "conversation_id", id: run.serverConversationId });
    }
  }
}

/**
 * Starts the fast lane only after conversation and attachments are resolved. It runs beside the
 * setup (agent.ts); a failure there falls through to the full brain like a hand-over.
 */
function startConversationFastLane(run: RunState): void {
  run.fastLaneReply = null;
  // A quick model answers small talk and what the org brief already covers before the full
  // setup (memory, skills, tools) runs; anything else falls through unchanged (fast-lane/).
  const origin = run.wa_notify ?? run.input.bodyJson.wa_chat_scope;
  const fastLaneChannel =
    run.input.emit &&
    run.appChatTurn &&
    run.serverConversationId &&
    run.callerUserId
      ? "app_chat"
      : // A team member (matched by the service-only caller phone) writing to Carmen 1:1.
        run.input.surface === "whatsapp" &&
          origin &&
          !isGroupChat(origin) &&
          run.callerCampaignerId
        ? "whatsapp_staff"
        : null;

  if (
    // A kept turn was already handed over by the fast lane (route-run-to-project.ts).
    !run.keptTurn &&
    fastLaneFits({
      message: String(run.command_text),
      channel: fastLaneChannel,
      isCarmen: run.isCarmenAgent,
      pinned: Boolean(
        run.deviceTurn.pinsModel ||
        run.input.brainEngine ||
        run.modelOverride ||
        run.pinSkillsOnly ||
        run.inWorkshopRequest ||
        run.task_mode ||
        run.automationRun ||
        run.input.bodyJson.carmen_automation ||
        run.findingDraftReply.shortCode ||
        run.findingDraftReply.approveCode ||
        asksForPictures(run.pictureRequest) ||
        (Array.isArray(run.task_skills) && run.task_skills.length > 0),
      ),
    })
  ) {
    run.fastLaneReply = run.dependencies
      .tryFastLane(run.supabase, run.input.emit, {
        tenantId: run.resolvedTenantId,
        userId: run.callerUserId,
        personaSource: run.personaSource,
        callerName: run.callerName,
        agentId: run.agent_id as string,
        agentName: run.agent.name || "כרמן",
        conversationId: run.serverConversationId,
        history:
          fastLaneChannel === "app_chat"
            ? run.serverConversationHistory
            : chatTurns(run.conversation_history),
        message: String(run.command_text),
        phoneDone: phoneDoneNote(run),
        replyKey: replyKeyOf(run),
        surface: run.input.surface,
        caller: {
          userId: run.callerUserId,
          role: run.callerRole,
          managedAgencyIds: run.callerManagedAgencyIds,
        },
        // Only a turn that may reach the caller's projects reads what they shared (aios#1710).
        sharedMemoryUserId: run.projectRoutes?.length ? run.callerUserId : null,
        openRouter: run.input.internalTail,
      })
      .catch((error: unknown) => {
        console.error("[AGENT] fast lane failed", error);
        return null;
      });
  }
}
