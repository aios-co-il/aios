import type { ToolExecutionContext } from "../tool-context.ts";
import {
  mayRouteToProject,
  projectCallerOf,
} from "../project-routes/authorize.ts";
import { findProjectByName } from "../../_shared/project-routes/match.ts";
import { loadProjectRoutes } from "../../_shared/project-routes/route.ts";
import { handOffOutcome } from "../../_shared/project-routes/hand-off.ts";
import { CHECKING_LINE } from "../../_shared/project-routes/hand-off-line.ts";
import { readWaNotifyTarget } from "../whatsapp-origin.ts";

type ContactProjectArgs = { project?: unknown; message?: unknown };

/**
 * Carmen's contact_project tool (aios#1624): sends a message to one of the caller's own Claude
 * projects, by the name Carmen read from free text. The same caller rules as the trigger words
 * apply, so only the route's owner, in their own app chat or from a listed phone, reaches it.
 */
export async function executeContactProject(
  args: ContactProjectArgs,
  context: ToolExecutionContext,
): Promise<{ success: boolean; message: string }> {
  const project = typeof args.project === "string" ? args.project : "";
  const message = typeof args.message === "string" ? args.message.trim() : "";
  if (!project || !message) {
    return { success: false, message: "project and message are required" };
  }

  // The run's origin chat, complete or not at all: a partial target never gets an answer.
  const waNotify = readWaNotifyTarget(context.waNotify) ?? null;
  const caller = projectCallerOf({
    appChatUser: context.approval?.devTaskTurn?.appChatUser === true,
    surface: context.surface,
    waNotify,
    callerCampaignerId: context.callerCampaignerId,
    callerUserId: context.userId,
    callerPhone: context.callerPhone,
  });
  if (!caller?.userId) {
    return { success: false, message: "אין פרויקטים זמינים בשיחה הזו." };
  }

  const routes = (
    await loadProjectRoutes(context.supabase, context.tenantId, caller.userId)
  ).filter((route) => mayRouteToProject(route, caller));
  const route = findProjectByName(project, routes);
  if (!route) {
    const known = routes.map((r) => r.label).join(", ") || "אין";
    return {
      success: false,
      message: `לא מצאתי פרויקט בשם "${project}". הפרויקטים הזמינים: ${known}.`,
    };
  }
  if (caller.channel === "app" && !context.conversationId) {
    return { success: false, message: "אין שיחה פתוחה שאליה תחזור התשובה." };
  }

  const outcome = await handOffOutcome(context.supabase, {
    route,
    content: message,
    tenantId: context.tenantId,
    userId: caller.userId,
    agentId: context.agentId ?? null,
    callerName: null,
    appConversationId:
      caller.channel === "app" ? (context.conversationId ?? null) : null,
    replyWhatsapp: caller.channel === "whatsapp" ? waNotify : null,
  });
  // A failed hand-off is not a success: Carmen tells the user instead of trying again.
  // Once sent she only says she is checking: the hand-off line is the app's, not hers to repeat.
  return {
    success: outcome.status !== "failed",
    message: outcome.status === "sent" ? CHECKING_LINE : outcome.reply,
  };
}
