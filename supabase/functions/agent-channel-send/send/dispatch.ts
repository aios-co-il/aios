import {
  applyBrainLimit,
  brainLevel,
  type BrainLevel,
} from "../../_shared/carmen/brain-access.ts";
import {
  activeSkinBlock,
  parseActiveSkin,
} from "../../_shared/carmen/active-skin.ts";
import { withBrowserTab } from "../../_shared/carmen/screen-context.ts";
import { dispatchSend } from "../../_shared/agent-channel/adapters.ts";
import {
  logChannelAction,
  setConversationStatus,
} from "../../_shared/agent-channel/store.ts";
import type {
  BrainRouteRow,
  ConversationMessageRow,
  InputMode,
  SendResult,
} from "../../_shared/agent-channel/types.ts";
import { recordDispatch } from "../dispatch-record.ts";
import { json } from "../respond.ts";
import type { Attachment } from "../attachments.ts";
import type { ChannelRequest } from "../request.ts";

export interface Dispatch {
  conversationId: string;
  route: BrainRouteRow;
  level: BrainLevel;
  content: string;
  attachments: Array<Attachment>;
  idempotencyKey: string;
  userMessage: ConversationMessageRow;
}

/** Warn when one conversation keeps sending to the same external brain. */
export async function checkLoopGuard(
  { sb, tenantId, agentId, action }: ChannelRequest,
  conversationId: string,
  route: BrainRouteRow,
): Promise<void> {
  const provider = String(route.provider || route.slug || "internal");
  if (
    action !== "send" ||
    provider === "internal" ||
    provider === "parliament"
  ) {
    return;
  }
  const { recordAndCheckLoopGuard } =
    await import("../../_shared/carmen-brain-flags.ts");
  const loopHit = recordAndCheckLoopGuard({ conversationId, provider });
  if (loopHit) {
    console.warn("[agent-channel-send] loop_guard", JSON.stringify(loopHit));
    await logChannelAction(sb, {
      tenantId,
      agentId,
      action: "loop_guard_warning",
      details: loopHit,
      status: "warn",
    });
  }
}

/** Hand the message to its brain, then record the outcome on the conversation. */
export async function dispatchToBrain(
  req: ChannelRequest,
  send: Dispatch,
): Promise<Response> {
  const { sb, tenantId, userId, agentId, accessRow, body } = req;
  const { conversationId, route } = send;
  // The session's skin reaches external brains as instructions in the task;
  // Carmen's own brain gets it from run-ai-agent instead.
  const skin =
    route.route_type === "internal"
      ? ""
      : await activeSkinBlock({
          slug: parseActiveSkin(body.active_skin),
          tenantId,
        });

  try {
    const result: SendResult = await dispatchSend({
      tenantId,
      userId,
      agentId,
      conversationId,
      route,
      // A "bug fixes only" grant writes the limit into the task.
      content: withBrowserTab(
        applyBrainLimit(
          send.level,
          skin ? `${skin.trim()}\n\n---\n\n${send.content}` : send.content,
        ),
        // The extension panel's browser tab joins the user's text for a brain dispatched
        // here. A model brain runs Carmen's loop: run-ai-agent adds the tab there, and
        // the smart router must pick a brain from the user's words alone.
        route.route_type === "model" ? null : body.context_metadata,
      ),
      attachments: send.attachments,
      inputMode: (body.input_mode || "typed") as InputMode,
      idempotencyKey: send.idempotencyKey,
      brainAllowed: (slug) => brainLevel(accessRow, slug) !== null,
      history: Array.isArray(body.conversation_history)
        ? body.conversation_history
        : [],
      screenContext: body.context_metadata,
    });
    await setConversationStatus(sb, conversationId, result.status);
    await recordDispatch(sb, {
      tenantId,
      idempotencyKey: send.idempotencyKey,
      storedMetadata: send.userMessage.metadata,
      result,
    });
    if (result.inline_reply) {
      await setConversationStatus(sb, conversationId, "idle");
    }
    return json(200, result);
  } catch (e) {
    await setConversationStatus(sb, conversationId, "error");
    // Store and API errors are often plain objects with a message.
    const message = (e as { message?: unknown } | null)?.message ?? e;
    console.error("[agent-channel-send]", message);
    return json(500, { error: String(message) });
  }
}
