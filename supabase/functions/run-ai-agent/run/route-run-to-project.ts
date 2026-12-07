import type { RunState } from "./state.ts";
import {
  mayRouteToProject,
  projectCallerOf,
  type ProjectCaller,
} from "../project-routes/authorize.ts";
import {
  parseProjectTrigger,
  type ProjectRoute,
} from "../../_shared/project-routes/match.ts";
import { loadProjectRoutes } from "../../_shared/project-routes/route.ts";
import { handOffToProject } from "../../_shared/project-routes/hand-off.ts";
import { readConversationTurns } from "./conversation-history.ts";
import { saveConversationTurn } from "./save-conversation-turn.ts";
import { turnFiles } from "./project-turn-files.ts";

/**
 * A message that starts with one of the caller's project words ("PA ...", "CTO ...") goes
 * straight to that Claude project, without Carmen's model (aios#1624). Loads the caller's
 * routes for the contact_project tool either way; a turn that may not reach a project loads none.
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

  const trigger = parseProjectTrigger(String(run.command_text ?? ""), routes);
  if (!trigger) {
    return;
  }

  const conversation = await appConversation(run, caller);
  const ack = await handOffToProject(run.supabase, {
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
  });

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

/** The caller's app conversation this turn belongs to, opening one when the chat has none. */
async function appConversation(
  run: RunState,
  caller: ProjectCaller,
): Promise<{
  id: string;
  history: ReturnType<typeof readConversationTurns>;
} | null> {
  if (caller.channel !== "app" || !caller.userId) {
    return null;
  }
  if (run.conversation_id) {
    const { data, error } = await run.supabase
      .from("ai_conversations")
      .select("id, messages")
      .eq("id", run.conversation_id)
      .eq("user_id", caller.userId)
      .eq("tenant_id", run.resolvedTenantId)
      .maybeSingle();
    if (error) {
      throw new Error(`project turn conversation: ${error.message}`);
    }
    if (data) {
      run.input.emit?.({ type: "conversation_id", id: data.id });
      return { id: data.id, history: readConversationTurns(data.messages) };
    }
  }

  const { data, error } = await run.supabase
    .from("ai_conversations")
    .insert({
      user_id: caller.userId,
      tenant_id: run.resolvedTenantId,
      title: String(run.command_text).slice(0, 60),
      messages: [],
    })
    .select("id")
    .single();
  if (error) {
    throw new Error(`project turn conversation: ${error.message}`);
  }
  run.input.emit?.({ type: "conversation_id", id: data.id });
  return { id: data.id, history: [] };
}
