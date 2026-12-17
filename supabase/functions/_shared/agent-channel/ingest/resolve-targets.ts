import type { CallbackPayload, ChannelSessionRow } from "../types.ts";
import { loadSession, serviceClient } from "../store.ts";
import { conversationTenant } from "./session.ts";
import { ChannelReplyValidationError, channelReplyNotFound } from "./errors.ts";

export type ResolvedIngestTargets = {
  conversationId: string;
  tenantId: string;
  session: ChannelSessionRow | null;
};

function callerTenantId(payload: CallbackPayload): string {
  return String(payload.tenant_id || "").trim();
}

function tenantMismatch(callerTenant: string, resourceTenant: string): boolean {
  return !!callerTenant && callerTenant !== resourceTenant;
}

/** Canonical conversation + tenant for a callback; never trust caller ids alone. */
export async function resolveIngestTargets(
  sb: ReturnType<typeof serviceClient>,
  payload: CallbackPayload,
): Promise<ResolvedIngestTargets> {
  const hintedConversationId = String(payload.conversation_id || "").trim();
  const hintedSessionId = String(payload.session_id || "").trim();
  const callerTenant = callerTenantId(payload);

  if (!hintedConversationId) {
    throw new ChannelReplyValidationError("conversation_id is required");
  }

  if (hintedSessionId) {
    const session = await loadSession(sb, hintedSessionId);
    if (!session) {
      throw channelReplyNotFound();
    }
    if (tenantMismatch(callerTenant, session.tenant_id)) {
      throw channelReplyNotFound();
    }
    if (
      hintedConversationId !== session.conversation_id &&
      hintedConversationId !== hintedSessionId
    ) {
      throw channelReplyNotFound();
    }
    if (
      hintedConversationId === hintedSessionId &&
      hintedConversationId !== session.conversation_id
    ) {
      throw channelReplyNotFound();
    }
    const convTenant = await conversationTenant(sb, session.conversation_id);
    if (!convTenant || tenantMismatch(callerTenant, convTenant)) {
      throw channelReplyNotFound();
    }
    if (convTenant !== session.tenant_id) {
      throw channelReplyNotFound();
    }
    return {
      conversationId: session.conversation_id,
      tenantId: callerTenant || session.tenant_id,
      session,
    };
  }

  const convTenant = await conversationTenant(sb, hintedConversationId);
  if (!convTenant || tenantMismatch(callerTenant, convTenant)) {
    throw channelReplyNotFound();
  }
  return {
    conversationId: hintedConversationId,
    tenantId: callerTenant || convTenant,
    session: null,
  };
}
