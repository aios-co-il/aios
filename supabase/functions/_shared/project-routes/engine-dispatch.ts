import { sendWhatsAppDirect } from "../agent-channel/whatsapp-direct.ts";
import {
  LABEL,
  type WhatsAppDirectProvider,
} from "../agent-channel/whatsapp-direct-logic.ts";
import type { WhatsAppDirectOptions } from "../agent-channel/whatsapp-direct-types.ts";
import {
  logWhatsAppCorrelation,
  newWhatsAppCorrelation,
} from "../whatsapp-channel/correlation.ts";
import { loadRouteGrokDestination } from "./grok-destination.ts";
import type { RouteEngine } from "./engine.ts";
import type { DbClient } from "../supabase-clients.ts";
import type { ProjectRoute } from "./route.ts";

function routeEngine(route: { engine: string }): RouteEngine {
  const engine = route.engine;
  return engine === "cursor" || engine === "grok" || engine === "claude"
    ? engine
    : "claude";
}

type EngineMessage = {
  tenantId: string;
  integrationId: string;
  connectionUserId: string | null;
  senderPhone: string;
  messageText: string;
};

/** Launches the route's engine with the message; empty ack on success (no interim WhatsApp line). */
export async function engineAck(
  sb: DbClient,
  message: EngineMessage,
  route: ProjectRoute,
  content: string,
): Promise<string | null> {
  const engine = routeEngine(route) as WhatsAppDirectProvider;
  if (engine === "claude" || !content) {
    return null;
  }
  const correlation = newWhatsAppCorrelation({
    tenantId: message.tenantId,
    integrationId: message.integrationId,
    projectRouteId: route.id,
    agentLabel: route.label,
    engine,
  });
  const options: WhatsAppDirectOptions = {
    projectRoute: {
      id: route.id,
      label: route.label,
      trigger_word: route.trigger_word,
      aliases: route.aliases ?? [],
    },
    correlationId: correlation.correlationId,
  };
  if (engine === "grok") {
    const destination = await loadRouteGrokDestination(sb, route);
    if (destination) {
      options.grokDestination = destination;
    }
  }
  logWhatsAppCorrelation("engine.dispatch", correlation, {
    contentChars: content.length,
  });
  try {
    const routed = await sendWhatsAppDirect(
      { ...message, messageText: content },
      { provider: engine, content },
      options,
    );
    if (!routed.handled || !routed.accepted) {
      console.warn(
        `[project-routes] ${LABEL[engine]} did not take ${route.label}'s message; sent to the project`,
      );
      return null;
    }
    logWhatsAppCorrelation("engine.accepted", correlation);
    return "";
  } catch (error) {
    console.error(
      `[project-routes] ${LABEL[engine]} failed for ${route.label}:`,
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
}
