/**
 * Before an app chat message goes to the owner's default Claude project, the fast lane answers
 * what needs no data, memory or action, as the live call does; it hands everything else over in
 * about a second, and only then does the project get the message. A member's own Claude is not
 * asked here: there the Claude comes before any API key (route-run-to-org-claude.ts).
 * A message that names the default project, as the app's chat with it does, is asked too; one
 * that names another project, carries pictures, drives a device or pins a model or skills
 * always goes straight on. Its answer streams; a hand-over adds no words of its own
 * (`beforeClaude`), so the Claude's answer is the only one in the chat (aios#1749).
 */
import type { RunState } from "./state.ts";
import { phoneDoneNote } from "../phone-turn/done-note.ts";
import type { ProjectCaller } from "../project-routes/authorize.ts";
import { replyKeyOf, type ConversationTurn } from "./conversation-history.ts";
import { fastLaneFits } from "../fast-lane/eligibility.ts";
import { deviceRequestOf } from "../device-turn/request.ts";
import { keptKindsOffered } from "./kept-turn.ts";
import type { ChatTarget } from "../../_shared/project-routes/focus.ts";

/** Whether the fast lane may answer before this project: only before the owner's default one. */
export function fastFirstTarget(target: NonNullable<ChatTarget>): boolean {
  return Boolean(target.byDefault || target.route.is_default);
}

/**
 * The fast lane's answer for this turn, or null when it gave none: the Claude gets the message
 * then, unless the turn is one Carmen's own brain keeps (run.keptTurn).
 */
export async function answerFastFirst(
  run: RunState,
  caller: ProjectCaller,
  conversation: { id: string; history: Array<ConversationTurn> },
): Promise<Response | null> {
  const message = String(run.command_text ?? "");
  const attachments = run.input.bodyJson?.attachments;
  // A device turn settles its waiting steps on the full path (device-turn/turn.ts).
  const device = deviceRequestOf(run.input.bodyJson);
  if (
    caller.channel !== "app" ||
    !caller.userId ||
    !run.input.emit ||
    (Array.isArray(attachments) && attachments.length > 0) ||
    device.announced.length > 0 ||
    device.continuation ||
    !fastLaneFits({
      message,
      channel: "app_chat",
      isCarmen: run.isCarmenAgent,
      pinned: Boolean(
        run.input.brainEngine ||
        run.modelOverride ||
        run.pinSkillsOnly ||
        run.inWorkshopRequest ||
        (Array.isArray(run.task_skills) && run.task_skills.length > 0) ||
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
      // Whole: the answer is saved over it; the model request trims its own context.
      history: conversation.history,
      message,
      phoneDone: phoneDoneNote(run),
      replyKey: replyKeyOf(run),
      surface: run.input.surface,
      caller: {
        userId: caller.userId,
        role: run.callerRole,
        managedAgencyIds: run.callerManagedAgencyIds,
      },
      // Only the owner's turns read what his projects shared (aios#1710), as on Carmen's chat.
      sharedMemoryUserId: run.projectRoutes?.length ? caller.userId : null,
      openRouter: run.input.internalTail,
      beforeClaude: true,
      keep: {
        kinds: keptKindsOffered(run),
        onKept: (kind) => {
          run.keptTurn = kind;
        },
      },
    })
    .catch((error: unknown) => {
      console.error("[AGENT] fast lane before a Claude failed", error);
      return null;
    });
}
