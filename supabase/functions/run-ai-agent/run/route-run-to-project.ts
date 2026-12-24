import type { RunState } from "./state.ts";
import {
  mayRouteToProject,
  projectCallerOf,
  type ProjectCaller,
} from "../project-routes/authorize.ts";
import type { ProjectRoute } from "../../_shared/project-routes/match.ts";
import { chatTarget } from "../../_shared/project-routes/focus.ts";
import {
  conversationChatKey,
  focusOn,
} from "../../_shared/project-routes/focus-store.ts";
import { loadProjectRoutes } from "../../_shared/project-routes/route.ts";
import {
  carmenTakesOver,
  handOffOutcome,
} from "../../_shared/project-routes/hand-off.ts";
import {
  appConversation,
  ownConversationId,
} from "./project-app-conversation.ts";
import { saveConversationTurn } from "./save-conversation-turn.ts";
import { turnFiles } from "./project-turn-files.ts";
import { routeWorkshopToProject } from "./route-workshop-to-project.ts";

/**
 * A message that starts with one of the caller's project words ("PA ...", "CTO ...") goes
 * straight to that Claude project, without Carmen's model (aios#1624), and so do the chat's next
 * messages until one names Carmen (focus.ts). In the app, a message with no project goes to the
 * owner's default route, and Carmen answers it when that project cannot take it (aios#1736).
 * Loads the caller's routes for the contact_project tool either way; a turn that may not reach a
 * project loads none.
 */
export async function routeRunToProject(
  run: RunState,
): Promise<Response | string | void> {
  run.projectRoutes = [];
  const caller = runProjectCaller(run);
  if (!caller?.userId) {
    return;
  }
  // The workshop screen's chat has its own project session, when its owner set one up.
  const workshop = await routeWorkshopToProject(run, caller);
  if (workshop) {
    return workshop;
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
    return;
  }

  const conversation = await appConversation(run, caller);
  // A chat that opens with a project's name has its conversation only now.
  const newChat =
    conversation && conversation.id !== run.conversation_id
      ? conversationChatKey(conversation.id)
      : null;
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
    content: trigger.content,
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
    });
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
 * The caller's routes. A failed read is logged and leaves the turn to Carmen as if the caller
 * had none: projects are an extra, never a reason for her turn to fail.
 */
async function callerRoutes(
  run: RunState,
  userId: string,
): Promise<Array<ProjectRoute>> {
  try {
    return await loadProjectRoutes(run.supabase, run.resolvedTenantId, userId);
  } catch (error) {
    console.error(
      "[project-routes] routes not read; the turn goes on without them:",
      error instanceof Error ? error.message : String(error),
    );
    return [];
  }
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
