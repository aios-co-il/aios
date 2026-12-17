import {
  findMessageByIdempotency,
  insertMessage,
} from "../agent-channel/store.ts";

const MANUAL_RESEND_WINDOW_MS = 90_000;

/** Reserves one summary send per recording (manual resend after a short window). */
export async function claimSummarySend(
  // deno-lint-ignore no-explicit-any
  admin: any,
  args: {
    tenantId: string;
    conversationId: string;
    recordingId: string;
    claimKey: string;
    manual: boolean;
  },
): Promise<boolean> {
  if (args.manual) {
    const existing = await findMessageByIdempotency(
      admin,
      args.tenantId,
      args.claimKey,
    );
    if (existing) {
      const age = Date.now() - new Date(existing.created_at).getTime();
      if (age < MANUAL_RESEND_WINDOW_MS) {
        return false;
      }
      await admin
        .from("ai_conversation_messages")
        .update({ idempotency_key: `${args.claimKey}:spent:${existing.id}` })
        .eq("id", existing.id);
    }
  }

  const { duplicate } = await insertMessage(admin, {
    tenant_id: args.tenantId,
    conversation_id: args.conversationId,
    role: "system",
    content: "סיכום פגישה נשלח לקרסר ישיר",
    event_type: "system",
    idempotency_key: args.claimKey,
    metadata: {
      purpose: "meeting_summary_claim",
      recording_id: args.recordingId,
    },
  });
  return !duplicate;
}
