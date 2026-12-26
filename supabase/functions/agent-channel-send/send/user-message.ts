import {
  duplicateSendResult,
  findMessageByIdempotency,
  insertMessage,
} from "../../_shared/agent-channel/store.ts";
import type {
  BrainRouteRow,
  ConversationMessageRow,
  SendResult,
} from "../../_shared/agent-channel/types.ts";
import type { Attachment } from "../attachments.ts";
import type { ChannelRequest } from "../request.ts";

export interface UserMessageInput {
  conversationId: string;
  route: BrainRouteRow;
  content: string;
  attachments: Array<Attachment>;
  idempotencyKey: string;
}

export type UserMessageOutcome =
  { row: ConversationMessageRow } | { reused: SendResult };

/** An earlier send with this idempotency key, as its result again. */
export async function earlierSend(
  { sb, tenantId }: Pick<ChannelRequest, "sb" | "tenantId">,
  idempotencyKey: string,
): Promise<SendResult | null> {
  const existing = await findMessageByIdempotency(sb, tenantId, idempotencyKey);
  return existing ? duplicateSendResult(existing) : null;
}

/** Store the user's message; a duplicate key returns the earlier send's result. */
export async function storeUserMessage(
  req: ChannelRequest,
  input: UserMessageInput,
): Promise<UserMessageOutcome> {
  const { sb, tenantId, body } = req;
  const { route, attachments } = input;
  const { row, duplicate } = await insertMessage(sb, {
    tenant_id: tenantId,
    conversation_id: input.conversationId,
    role: "user",
    speaker: "user",
    // Model brains share provider "model"; their thread is keyed by slug.
    channel:
      route.route_type === "model" ? route.slug : route.provider || route.slug,
    content: input.content,
    idempotency_key: input.idempotencyKey,
    metadata: {
      input_mode: body.input_mode || "typed",
      delivery_mode: body.input_mode === "realtime_voice" ? "realtime" : "text",
      ...(attachments.length ? { attachments } : {}),
      ...(body.context_metadata && typeof body.context_metadata === "object"
        ? { context: body.context_metadata }
        : {}),
    },
  });
  if (duplicate) {
    const reused = await earlierSend(req, input.idempotencyKey);
    if (reused) {
      return { reused };
    }
  }
  return { row };
}
