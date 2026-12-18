import type { DbClient } from "../supabase-clients.ts";

/** Target terminal status when delivering a Cursor handoff reply. */
export type CursorHandoffReplyStatus = "answered" | "finished" | "error";

/** Input for delivering one prefixed reply into a Cursor handoff's reply_session. */
export type DeliverCursorHandoffReplyParams = {
  handoffId: string;
  tenantId: string;
  text: string;
  targetStatus?: CursorHandoffReplyStatus;
  prUrl?: string | null;
};

/** Result of the idempotent cursor_handoff_reply RPC. */
export type DeliverCursorHandoffReplyResult = {
  alreadyAnswered: boolean;
  status: string;
  replySession: string;
  queuedMessageId: string | null;
};

/** Minimal RPC client interface so callers and tests can inject a fake client. */
export type CursorHandoffReplyClient = Pick<DbClient, "rpc">;

/**
 * Delivers one answer or sweep status line into the handoff's active Claude route session
 * through the service-role `cursor_handoff_reply` RPC (which delegates to
 * `deliver_route_session_message`). Idempotent: at most one message is queued per handoff.
 */
export async function deliverCursorHandoffReply(
  sb: CursorHandoffReplyClient,
  params: DeliverCursorHandoffReplyParams,
): Promise<DeliverCursorHandoffReplyResult> {
  const { data, error } = await sb.rpc("cursor_handoff_reply", {
    p_handoff_id: params.handoffId,
    p_tenant_id: params.tenantId,
    p_text: params.text,
    p_target_status: params.targetStatus ?? "answered",
    p_pr_url: params.prUrl ?? undefined,
  });

  if (error) {
    throw new Error(error.message);
  }

  const payload = parseReplyPayload(data);
  return {
    alreadyAnswered: payload.already_answered === true,
    status: typeof payload.status === "string" ? payload.status : "answered",
    replySession:
      typeof payload.reply_session === "string" ? payload.reply_session : "",
    queuedMessageId:
      typeof payload.queued_message_id === "string"
        ? payload.queued_message_id
        : null,
  };
}

/** Validates the JSON payload returned by `cursor_handoff_reply`. */
function parseReplyPayload(value: unknown): Record<string, unknown> {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}
