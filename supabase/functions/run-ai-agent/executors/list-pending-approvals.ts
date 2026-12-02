import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolNumberSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { loadApprovalPick } from "../approvals/pick.ts";
import { approvalDisplayCode } from "../approvals/codes.ts";

type ListPendingApprovalsArgs = { limit?: number };

/** Lists approvals with the caller's originating chat binding, even without a delivery target. */
export async function executeListPendingApprovals(
  args: ListPendingApprovalsArgs,
  context: ToolExecutionContext,
) {
  const input = listPendingApprovalsInputSchema.parse(args);

  const {
    supabase,
    tenantId,
    callerPhone,
    surface,
    conversationId,
    actorUserId,
    waNotify,
  } = context;

  // Only requests this caller may approve, each with the short code for "כן <קוד>".
  const pick = await loadApprovalPick(supabase, tenantId, {
    userId: actorUserId,
    surface,
    conversationId,
    waChatId: waNotify?.chat_id ?? context.waChatScope?.chat_id,
    phone: callerPhone,
  });
  const approvals = pick.pickable.slice(0, input.limit ?? 10).map((r) => ({
    code: approvalDisplayCode(r, pick.pickable),
    id: r.id,
    title: r.title,
    description: r.description,
    tool_name: r.tool_name,
    created_at: r.created_at,
    requested_by: r.requested_by,
    mine: r.requested_by === actorUserId,
  }));
  const bound = pick.kind === "match" ? pick.row : null;
  return {
    count: approvals.length,
    approvals,
    bound_approval_id: bound?.id || null,
    instruction_for_carmen: bound
      ? `כשהמשתמש מאשר ("כן"/"מאשר") — קראי ל-execute_pending_approval עם approval_id=${bound.id}. אל תיצרי בקשה חדשה.`
      : 'ל"כן" לבד אין בקשה אחת של המשתמש בשיחה הזו. כדי לאשר בקשה מהרשימה, המשתמש עונה "כן" ואחריו הקוד (למשל "כן 1234").',
  };
}

/** Fields consumed by listPendingApprovals; parse once before executing the tool. */
const listPendingApprovalsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
  }),
);
