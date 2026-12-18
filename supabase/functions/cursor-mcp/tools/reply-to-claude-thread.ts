import type { ToolArgs, ToolCtx } from "./contracts.ts";
import {
  deliverCursorHandoffReply,
  type CursorHandoffReplyClient,
} from "../../_shared/cursor-handoff/deliver-reply.ts";
import { serviceClient } from "../../_shared/supabase-clients.ts";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The reply_to_claude_thread tool's schema. */
export const replyToClaudeThreadSchema = {
  name: "reply_to_claude_thread",
  description:
    "Deliver one answer back into the Claude project thread that launched this Cursor agent via cursor_launch. " +
    "Active chat route only; prefixed with [Cursor agent <name>]; idempotent (at most one answer per handoff).",
  inputSchema: {
    type: "object",
    properties: {
      handoff_id: {
        type: "string",
        description: "Handoff UUID from the task prompt footer.",
      },
      text: {
        type: "string",
        description:
          "Answer or status update to post back to the Claude thread.",
      },
    },
    required: ["handoff_id", "text"],
  },
};

/** Delivers one idempotent, tenant-scoped reply into the handoff's Claude reply_session. */
export async function replyToClaudeThreadTool(
  args: ToolArgs,
  ctx: ToolCtx,
  createClient: () => CursorHandoffReplyClient = serviceClient,
): Promise<string> {
  const handoffId = String(args?.handoff_id ?? "").trim();
  const text = String(args?.text ?? "").trim();

  if (!handoffId || !UUID_RE.test(handoffId)) {
    throw new Error("handoff_id must be a valid UUID");
  }
  if (!text) {
    throw new Error("text is required");
  }
  if (!ctx.tenantId) {
    throw new Error("Tenant context is required");
  }

  const result = await deliverCursorHandoffReply(createClient(), {
    handoffId,
    tenantId: ctx.tenantId,
    text,
    targetStatus: "answered",
  });

  if (result.alreadyAnswered) {
    return "Already answered (idempotent). No duplicate message was queued.";
  }

  return `Answer queued for Claude thread (${result.replySession}).`;
}
