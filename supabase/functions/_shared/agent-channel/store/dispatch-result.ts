import { z } from "npm:zod@3.25.76";

import {
  channelProviders,
  conversationStatuses,
  type SendResult,
} from "../dispatch-contract.ts";

const sendResult: z.ZodType<SendResult> = z.object({
  ok: z.literal(true),
  kind: z.enum(channelProviders),
  conversation_id: z.string(),
  session_id: z.string().optional(),
  run_id: z.string().optional(),
  status: z.enum(conversationStatuses),
  stream: z.boolean(),
  accepted_message: z.string(),
  external_url: z.string().nullable().optional(),
  capabilities: z.object({
    streaming_reply: z.boolean(),
    async_reply: z.boolean(),
    persistent_thread: z.boolean(),
    attachments: z.boolean(),
    tool_calls: z.boolean(),
    callback_required: z.boolean(),
    supports_cancel: z.boolean(),
  }),
  inline_reply: z.string().optional(),
  speaker: z.string().optional(),
  run_brain: z.string().optional(),
});

/** Validate the replay contract while retaining provider extension fields. */
export function readStoredDispatch(value: unknown): SendResult {
  const envelope = z.record(z.unknown()).safeParse(value);
  const result = sendResult.safeParse(value);
  if (!envelope.success || !result.success) {
    console.error("[agent-channel] invalid cached dispatch result");
    // Returning no result would allow an idempotent retry to dispatch again.
    throw new Error("Unable to replay stored dispatch result");
  }

  const capabilities = z.record(z.unknown()).parse(envelope.data.capabilities);

  return {
    ...envelope.data,
    ...result.data,
    capabilities: { ...capabilities, ...result.data.capabilities },
  };
}
