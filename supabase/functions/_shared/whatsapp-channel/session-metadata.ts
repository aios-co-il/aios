import type { WhatsAppReplyTarget } from "../agent-channel/whatsapp-direct-logic.ts";

/** Stored on agent_channel_sessions.metadata for WhatsApp direct / project-engine turns. */
export type WhatsAppSessionMetadata = {
  reply_whatsapp?: WhatsAppReplyTarget;
  whatsapp_agent?: {
    display_label: string;
    /** The route's Hebrew name for reply labels, when display_label is not Hebrew. */
    reply_label?: string | null;
    project_route_id?: string | null;
    correlation_id?: string | null;
  };
};

/** The label a WhatsApp reply of this session opens with: the route's Hebrew name first. */
export function whatsAppAgentLabel(metadata: unknown): string | null {
  const agent = (metadata as WhatsAppSessionMetadata | null)?.whatsapp_agent;
  return agent?.reply_label?.trim() || agent?.display_label?.trim() || null;
}
