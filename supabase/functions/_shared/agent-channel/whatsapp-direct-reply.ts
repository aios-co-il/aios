// An agent's callback reply, back to the WhatsApp chat that asked for it (whatsapp-direct.ts).
import { postManusWaSend, senderAccepted } from "../whatsapp/manus-send.ts";
import {
  whatsAppReplyText,
  type WhatsAppReplyTarget,
} from "./whatsapp-direct-logic.ts";
import {
  type WhatsAppSessionMetadata,
  whatsAppAgentLabel,
} from "../whatsapp-channel/session-metadata.ts";
import {
  logWhatsAppCorrelation,
  newWhatsAppCorrelation,
} from "../whatsapp-channel/correlation.ts";
import {
  rememberWhatsAppOutboundEcho,
  splitWhatsAppSegments,
} from "../whatsapp-channel/outbound.ts";

/** Send an agent's callback reply back to the WhatsApp chat that asked for it. null = not a WhatsApp session. */
export async function deliverWhatsAppReply(
  sessionMetadata: unknown,
  tenantId: string,
  provider: string,
  content: string,
): Promise<boolean | null> {
  const target = (sessionMetadata as WhatsAppSessionMetadata | null)
    ?.reply_whatsapp;
  if (
    !target?.integration_id ||
    !target.phone_number ||
    !target.connection_user_id
  ) {
    return null;
  }
  const displayLabel = whatsAppAgentLabel(sessionMetadata);
  const meta = sessionMetadata as {
    whatsapp_agent?: {
      correlation_id?: string | null;
      project_route_id?: string | null;
    };
  } | null;
  const correlation = newWhatsAppCorrelation({
    correlationId: meta?.whatsapp_agent?.correlation_id ?? undefined,
    tenantId,
    integrationId: target.integration_id,
    projectRouteId: meta?.whatsapp_agent?.project_route_id ?? null,
    agentLabel: displayLabel,
    engine: provider,
  });
  const message = whatsAppReplyText(provider, content, displayLabel);
  logWhatsAppCorrelation("outbound.reply", correlation, {
    chars: message.length,
  });
  let delivered = true;
  for (const segment of splitWhatsAppSegments(message)) {
    rememberWhatsAppOutboundEcho({
      tenantId,
      chatKey: target.phone_number,
      message: segment,
    });
    const outcome = await postManusWaSend("staff_alert", {
      integrationId: target.integration_id,
      tenantId,
      phoneNumber: target.phone_number,
      senderUserId: target.connection_user_id,
      message: segment,
    });
    if (!senderAccepted(outcome)) {
      delivered = false;
      break;
    }
  }
  return delivered;
}
