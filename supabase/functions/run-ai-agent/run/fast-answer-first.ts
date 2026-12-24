/**
 * Before an app chat message goes to a Claude (the owner's default project, or the member's own
 * Claude), the fast lane answers what needs no data, memory or action, as the live call does; it
 * hands everything else over in about a second, and only then does the Claude get the message.
 * A message that names a project, carries pictures or pins a model always goes straight on.
 */
import type { RunState } from "./state.ts";
import type { ProjectCaller } from "../project-routes/authorize.ts";
import type { ConversationTurn } from "./conversation-history.ts";
import { fastLaneFits } from "../fast-lane/eligibility.ts";

/** How many turns of the chat the fast lane reads, as on Carmen's own chat. */
const FAST_HISTORY_TURNS = 24;

/** The fast lane's answer for this turn, or null when the Claude should get it. */
export async function answerFastFirst(
  run: RunState,
  caller: ProjectCaller,
  conversation: { id: string; history: Array<ConversationTurn> },
): Promise<Response | null> {
  const message = String(run.command_text ?? "");
  const attachments = run.input.bodyJson?.attachments;
  if (
    caller.channel !== "app" ||
    !caller.userId ||
    !run.input.emit ||
    (Array.isArray(attachments) && attachments.length > 0) ||
    !fastLaneFits({
      message,
      channel: "app_chat",
      isCarmen: run.isCarmenAgent,
      pinned: Boolean(
        run.input.brainEngine ||
        run.modelOverride ||
        run.pinSkillsOnly ||
        run.task_mode ||
        run.automationRun,
      ),
    })
  ) {
    return null;
  }
  return await run.dependencies
    .tryFastLane(run.supabase, run.input.emit, {
      tenantId: run.resolvedTenantId,
      userId: caller.userId,
      personaSource: run.personaSource,
      callerName: run.callerName,
      agentId: run.agent_id as string,
      agentName: run.agent.name || "כרמן",
      conversationId: conversation.id,
      history: conversation.history.slice(-FAST_HISTORY_TURNS),
      message,
      surface: run.input.surface,
      caller: {
        userId: caller.userId,
        role: run.callerRole,
        managedAgencyIds: run.callerManagedAgencyIds,
      },
      // Only the owner's turns read what his projects shared (aios#1710), as on Carmen's chat.
      sharedMemoryUserId: run.projectRoutes?.length ? caller.userId : null,
    })
    .catch((error: unknown) => {
      console.error("[AGENT] fast lane before a Claude failed", error);
      return null;
    });
}
