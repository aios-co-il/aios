import type { WhatsAppReplyTarget } from "../agent-channel/whatsapp-direct-logic.ts";

/** Stored on agent_channel_sessions.metadata for WhatsApp direct / project-engine turns. */
export type WhatsAppSessionMetadata = {
  reply_whatsapp?: WhatsAppReplyTarget;
  whatsapp_agent?: {
    display_label: string;
    project_route_id?: string | null;
    correlation_id?: string | null;
  };
};

export function whatsAppAgentLabel(metadata: unknown): string | null {
  const meta = metadata as WhatsAppSessionMetadata | null;
  return meta?.whatsapp_agent?.display_label?.trim() || null;
}
