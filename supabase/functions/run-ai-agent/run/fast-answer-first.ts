/**
 * Before an app chat message goes to the owner's default Claude project, the fast lane answers
 * what needs no data, memory or action, as the live call does; it hands everything else over in
 * about a second, and only then does the project get the message. A member's own Claude is not
 * asked here: there the Claude comes before any API key (route-run-to-org-claude.ts).
 * A message that names the default project, as the app's chat with it does, is asked too; one
 * that names another project, carries pictures, drives a device or pins a model or skills
 * always goes straight on. The fast lane's words are held until it answered: what it wrote before
 * a hand-over never reaches the chat, where the Claude's answer is the only one (aios#1749).
 */
import type { RunState } from "./state.ts";
import type { ProjectCaller } from "../project-routes/authorize.ts";
import type { ConversationTurn } from "./conversation-history.ts";
import { fastLaneFits } from "../fast-lane/eligibility.ts";
import { deviceRequestOf } from "../device-turn/request.ts";
import type { ChatTarget } from "../../_shared/project-routes/focus.ts";

/** Whether the fast lane may answer before this project: only before the owner's default one. */
export function fastFirstTarget(target: NonNullable<ChatTarget>): boolean {
  return Boolean(target.byDefault || target.route.is_default);
}

/** The fast lane's answer for this turn, or null when the Claude should get it. */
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
  const held: Array<unknown> = [];
  const reply = await run.dependencies
    .tryFastLane(run.supabase, (event) => held.push(event), {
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
      surface: run.input.surface,
      caller: {
        userId: caller.userId,
        role: run.callerRole,
        managedAgencyIds: run.callerManagedAgencyIds,
      },
      // Only the owner's turns read what his projects shared (aios#1710), as on Carmen's chat.
      sharedMemoryUserId: run.projectRoutes?.length ? caller.userId : null,
      openRouter: run.input.internalTail,
    })
    .catch((error: unknown) => {
      console.error("[AGENT] fast lane before a Claude failed", error);
      return null;
    });
  if (reply) {
    held.forEach((event) => run.input.emit?.(event));
  }
  return reply;
}
