import type { RunState } from "./state.ts";
import {
  mayRouteToProject,
  type ProjectCaller,
} from "../project-routes/authorize.ts";
import {
  loadWorkshopRoute,
  scopeId,
  workshopContent,
} from "../../_shared/project-routes/workshop-route.ts";
import { handOffOutcome } from "../../_shared/project-routes/hand-off.ts";
import {
  workshopArtifactIdFrom,
  workshopItemIdFrom,
  workshopSceneIdFrom,
} from "../../_shared/workshop/role-project.ts";
import { appConversation } from "./project-app-conversation.ts";
import { saveConversationTurn } from "./save-conversation-turn.ts";

/**
 * A workshop chat turn goes to the owner's workshop route (a dedicated session of the marketing
 * project) instead of Carmen's model. Returns the response, or undefined when the turn is not
 * the workshop's, the caller has no workshop route, or the hand-off failed: Carmen then answers
 * as before. Only the signed-in owner's own app turn reaches a route (authorize.ts).
 */
export async function routeWorkshopToProject(
  run: RunState,
  caller: ProjectCaller,
): Promise<Response | void> {
  if (!run.inWorkshopRequest || caller.channel !== "app" || !caller.userId) {
    return;
  }
  let route;
  try {
    route = await loadWorkshopRoute(
      run.supabase,
      run.resolvedTenantId,
      caller.userId,
    );
  } catch (error) {
    console.error(
      "[workshop-route] not read; Carmen answers:",
      error instanceof Error ? error.message : String(error),
    );
    return;
  }
  if (!route || !mayRouteToProject(route, caller)) {
    return;
  }
  const conversation = await appConversation(run, caller);
  const body = run.input.bodyJson;
  const outcome = await handOffOutcome(run.supabase, {
    route,
    content: workshopContent(String(run.command_text ?? ""), {
      itemId: scopeId(workshopItemIdFrom(body)),
      artifactId: scopeId(workshopArtifactIdFrom(body)),
      sceneId: scopeId(workshopSceneIdFrom(body)),
      clientId: scopeId(body.workshop_client_id),
    }),
    tenantId: run.resolvedTenantId,
    userId: caller.userId,
    agentId: run.agent_id ?? null,
    callerName: run.callerName,
    appConversationId: conversation?.id ?? null,
    replyWhatsapp: null,
    park: false,
  });
  if (outcome.status === "failed") {
    console.warn("[workshop-route] hand-off failed; Carmen answers");
    if (conversation) {
      run.conversation_id = conversation.id;
    }
    return;
  }
  if (conversation) {
    await saveConversationTurn(run.supabase, {
      tenantId: run.resolvedTenantId,
      userId: caller.userId,
      conversationId: conversation.id,
      history: conversation.history,
      message: String(run.command_text),
      answer: outcome.reply,
    });
  }
  run.input.emit?.({ type: "token", content: outcome.reply });
  return new Response(
    JSON.stringify({
      success: true,
      output: outcome.reply,
      agent_name: run.agent.name,
      project: route.label,
    }),
    {
      headers: {
        ...run.dependencies.corsHeaders,
        "Content-Type": "application/json",
      },
    },
  );
}
