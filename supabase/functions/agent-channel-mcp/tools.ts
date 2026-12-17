import { ingestChannelReply } from "../_shared/agent-channel/ingest.ts";
import { resolveCallbackOrigin } from "../_shared/agent-channel/logic.ts";
import {
  findMessageByIdempotency,
  loadSession,
  serviceClient,
} from "../_shared/agent-channel/store.ts";
import type { CallbackPayload } from "../_shared/agent-channel/types.ts";
import {
  bucketFileStore,
  createSessionUpload,
  replyAttachments,
  requireRunningSession,
} from "./session-files.ts";

export { TOOLS } from "./tool-schemas.ts";

export async function handleTool(
  name: string,
  args: Record<string, unknown>,
): Promise<string> {
  const conversationId = String(
    args?.conversation_id ?? args?.conversationId ?? "",
  ).trim();
  const sb = serviceClient();
  const sessionId = String(args?.session_id ?? args?.sessionId ?? "").trim();
  const session = sessionId ? await loadSession(sb, sessionId) : null;
  if (name === "upload_aios_file") {
    return await uploadLinkText(sb, session, conversationId, args?.file_name);
  }

  const content = String(args?.content ?? args?.message ?? "").trim();
  if (!conversationId || !content) {
    throw new Error("conversation_id and content are required");
  }
  if (args?.attachments != null && name !== "reply_to_aios_session") {
    throw new Error("attachments go with reply_to_aios_session");
  }
  const idempotencyKey = args?.idempotency_key
    ? String(args.idempotency_key)
    : undefined;
  const attachments = await replyAttachments({
    store: bucketFileStore(sb),
    session,
    conversationId,
    requested: args?.attachments,
    alreadyDelivered: async () =>
      Boolean(
        idempotencyKey &&
        session &&
        (await findMessageByIdempotency(sb, session.tenant_id, idempotencyKey)),
      ),
  });
  const tenantId =
    String(args?.tenant_id ?? args?.tenantId ?? "").trim() ||
    session?.tenant_id;
  const origin = resolveCallbackOrigin(
    args?.origin as string | undefined,
    session?.provider,
  );

  const eventType =
    name === "publish_aios_progress"
      ? "progress"
      : name === "request_aios_approval"
        ? "approval_request"
        : "message";

  const payload: CallbackPayload = {
    tenant_id: tenantId,
    conversation_id: conversationId,
    session_id: session ? sessionId : undefined,
    origin,
    content,
    event_type: eventType,
    idempotency_key: idempotencyKey,
    parliament_round:
      args?.parliament_round != null
        ? Number(args.parliament_round)
        : undefined,
    metadata: attachments.length ? { attachments } : undefined,
  };
  const result = await ingestChannelReply(payload);
  if (result.duplicate) {
    return "Already delivered (idempotent). No duplicate message was created.";
  }
  if (eventType === "approval_request") {
    return "Approval request posted to the AIOS conversation. Wait for David.";
  }
  if (eventType === "progress") {
    return "Progress note posted to the AIOS conversation.";
  }
  return "Answer delivered to the AIOS Carmen conversation.";
}

/** The upload link for one file, as the JSON text the agent reads. */
async function uploadLinkText(
  sb: ReturnType<typeof serviceClient>,
  session: Awaited<ReturnType<typeof loadSession>>,
  conversationId: string,
  fileName: unknown,
): Promise<string> {
  if (typeof fileName !== "string" || !fileName.trim()) {
    throw new Error("file_name is required");
  }
  const upload = await createSessionUpload(
    bucketFileStore(sb),
    requireRunningSession(session, conversationId),
    fileName,
  );
  return JSON.stringify({
    ...upload,
    next:
      "PUT the file bytes to upload_url with the file's Content-Type header, then pass " +
      "{ path, name } in attachments of reply_to_aios_session.",
  });
}
