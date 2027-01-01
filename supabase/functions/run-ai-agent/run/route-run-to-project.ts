import type { RunState } from "./state.ts";
import {
  mayRouteToProject,
  projectCallerOf,
  type ProjectCaller,
} from "../project-routes/authorize.ts";
import { chatTarget } from "../../_shared/project-routes/focus.ts";
import {
  conversationChatKey,
  focusOn,
} from "../../_shared/project-routes/focus-store.ts";
import { callerRoutes } from "./project-caller-routes.ts";
import {
  carmenTakesOver,
  handOffOutcome,
} from "../../_shared/project-routes/hand-off.ts";
import type { HandOffEvent } from "../../_shared/project-routes/hand-off-line.ts";
import {
  appConversation,
  ownConversationId,
} from "./project-app-conversation.ts";
import { replyKeyOf } from "./conversation-history.ts";
import { saveConversationTurn } from "./save-conversation-turn.ts";
import { turnFiles } from "./project-turn-files.ts";
import { routeRunToOrgClaude } from "./route-run-to-org-claude.ts";
import { phoneDoneNote } from "../phone-turn/done-note.ts";
import { answerFastFirst, fastFirstTarget } from "./fast-answer-first.ts";

/**
 * A message that starts with one of the caller's project words ("PA ...", "CTO ...") goes
 * straight to that Claude project, without Carmen's model (aios#1624), and so do the chat's next
 * messages until one names Carmen (focus.ts). In the app, a message for the owner's default route,
 * named or not, gets the fast lane first (fast-answer-first.ts), and a Spotify request stays with
 * Carmen's own brain, whose tools are always the released ones; one with no route goes to the
 * member's own Claude (route-run-to-org-claude.ts). Loads the caller's routes for contact_project either way.
 */
export async function routeRunToProject(
  run: RunState,
): Promise<Response | string | void> {
  run.projectRoutes = [];
  const caller = runProjectCaller(run);
  if (!caller?.userId) {
    return;
  }

  const routes = (await callerRoutes(run, caller.userId)).filter((route) =>
    mayRouteToProject(route, caller),
  );
  run.projectRoutes = routes;

  // On WhatsApp the private-chat hand-off already applied the chat's project and its default
  // (focus.ts): a message that reaches Carmen there is one the default project did not take.
  const trigger = await chatTarget(run.supabase, {
    tenantId: run.resolvedTenantId,
    chatKey: conversationChatKey(await ownConversationId(run, caller)),
    message: String(run.command_text ?? ""),
    routes,
    useDefault: caller.channel !== "whatsapp",
  });
  if (!trigger) {
    return await routeRunToOrgClaude(run, caller);
  }

  const conversation = await appConversation(run, caller);
  // A chat that opens with a project's name has its conversation only now.
  const newChat =
    conversation && conversation.id !== run.conversation_id
      ? conversationChatKey(conversation.id)
      : null;
  const fast =
    fastFirstTarget(trigger) && conversation
      ? await answerFastFirst(run, caller, conversation)
      : null;
  if (fast) {
    return fast;
  }
  if (run.keptTurn && conversation) {
    // Carmen's own brain answers in the chat this turn already opened.
    run.conversation_id = conversation.id;
    return;
  }
  if (newChat) {
    await focusOn(
      run.supabase,
      run.resolvedTenantId,
      newChat,
      trigger.route.id,
    );
  }
  const outcome = await handOffOutcome(run.supabase, {
    route: trigger.route,
    content: trigger.content + phoneDoneNote(run),
    tenantId: run.resolvedTenantId,
    userId: caller.userId,
    agentId: run.agent_id ?? null,
    callerName: run.callerName,
    appConversationId: conversation?.id ?? null,
    replyWhatsapp:
      caller.channel === "whatsapp" ? (run.wa_notify ?? null) : null,
    files: await turnFiles(run),
    park: !trigger.byDefault,
  });
  if (carmenTakesOver(trigger, outcome)) {
    // Carmen answers in the chat this turn already opened, not in a second one.
    if (conversation) {
      run.conversation_id = conversation.id;
    }
    return;
  }
  const ack = outcome.reply;

  if (conversation) {
    await saveConversationTurn(run.supabase, {
      tenantId: run.resolvedTenantId,
      userId: caller.userId,
      conversationId: conversation.id,
      history: conversation.history,
      message: String(run.command_text),
      answer: ack,
      replyKey: replyKeyOf(run),
    });
  }
  if (outcome.status === "sent") {
    const handOff: HandOffEvent = {
      type: "handoff",
      label: trigger.route.label,
      own: false,
    };
    run.input.emit?.(handOff);
  }
  run.input.emit?.({ type: "token", content: ack });

  return new Response(
    JSON.stringify({
      success: true,
      output: ack,
      agent_name: run.agent.name,
      project: trigger.route.label,
    }),
    {
      headers: {
        ...run.dependencies.corsHeaders,
        "Content-Type": "application/json",
      },
    },
  );
}

/**
 * Who is asking, when this turn may reach a project at all. Only the WhatsApp webhook sets the
 * whatsapp surface (bindRunAgentCaller); automations, tasks and copies never reach a project.
 */
function runProjectCaller(run: RunState): ProjectCaller | null {
  if (
    !run.isCarmenAgent ||
    run.automationRun ||
    run.pinSkillsOnly ||
    run.task_mode
  ) {
    return null;
  }
  const surface = run.input.surface;
  return projectCallerOf({
    appChatUser:
      run.input.request.authKind === "user" &&
      (surface === "internal_chat" || surface === "aios"),
    surface,
    waNotify: run.wa_notify,
    callerCampaignerId: run.callerCampaignerId,
    callerUserId: run.callerUserId,
    callerPhone: run.callerPhone,
  });
}
