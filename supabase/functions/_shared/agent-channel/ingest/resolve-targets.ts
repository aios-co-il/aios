import type { CallbackPayload, ChannelSessionRow } from "../types.ts";
import { loadSession, serviceClient } from "../store.ts";
import { conversationTenant } from "./session.ts";
import { ChannelReplyValidationError } from "./errors.ts";

export type ResolvedIngestTargets = {
  conversationId: string;
  tenantId: string;
  session: ChannelSessionRow | null;
};

/** Canonical conversation + tenant for a callback; never trust caller ids alone. */
export async function resolveIngestTargets(
  sb: ReturnType<typeof serviceClient>,
  payload: CallbackPayload,
): Promise<ResolvedIngestTargets> {
  const hintedConversationId = String(payload.conversation_id || "").trim();
  const hintedSessionId = String(payload.session_id || "").trim();
  const hintedTenantId = String(payload.tenant_id || "").trim();

  if (!hintedConversationId) {
    throw new ChannelReplyValidationError("conversation_id is required");
  }

  if (hintedSessionId) {
    const session = await loadSession(sb, hintedSessionId);
    if (!session) {
      throw new ChannelReplyValidationError(
        `session_id ${hintedSessionId} was not found in this AIOS environment (wrong Supabase project or stale id)`,
        404,
      );
    }
    if (
      hintedConversationId !== session.conversation_id &&
      hintedConversationId !== hintedSessionId
    ) {
      throw new ChannelReplyValidationError(
        `conversation_id ${hintedConversationId} does not match session ${hintedSessionId} ` +
          `(session belongs to conversation_id ${session.conversation_id}). ` +
          `Pass the aios_conversation_id from the dispatch metadata, not the session id.`,
      );
    }
    if (
      hintedConversationId === hintedSessionId &&
      hintedConversationId !== session.conversation_id
    ) {
      throw new ChannelReplyValidationError(
        `conversation_id and session_id look swapped: you passed the session uuid as conversation_id. ` +
          `Use aios_conversation_id=${session.conversation_id} and aios_session_id=${session.id}.`,
      );
    }
    if (hintedTenantId && hintedTenantId !== session.tenant_id) {
      throw new ChannelReplyValidationError(
        `tenant_id does not match the session's tenant (${session.tenant_id})`,
      );
    }
    const convTenant = await conversationTenant(sb, session.conversation_id);
    if (!convTenant) {
      throw new ChannelReplyValidationError(
        `conversation_id ${session.conversation_id} is missing for this session`,
        404,
      );
    }
    if (convTenant !== session.tenant_id) {
      throw new ChannelReplyValidationError(
        "session tenant does not match conversation",
      );
    }
    return {
      conversationId: session.conversation_id,
      tenantId: session.tenant_id,
      session,
    };
  }

  const convTenant = await conversationTenant(sb, hintedConversationId);
  if (!convTenant) {
    throw new ChannelReplyValidationError(
      `conversation_id ${hintedConversationId} was not found in this AIOS environment. ` +
        `Include session_id from the dispatch metadata or verify you are on the correct MCP connection.`,
      404,
    );
  }
  if (hintedTenantId && hintedTenantId !== convTenant) {
    throw new ChannelReplyValidationError(
      `tenant_id does not match the conversation's tenant (${convTenant})`,
    );
  }
  return {
    conversationId: hintedConversationId,
    tenantId: hintedTenantId || convTenant,
    session: null,
  };
}
