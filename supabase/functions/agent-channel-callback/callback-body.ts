import { z } from "npm:zod@3.25.76";
import { MESSAGE_EVENT_TYPES } from "../_shared/agent-channel/message-event.ts";
const metadataSchema = z.record(z.unknown());

const trimmedText = z.unknown().transform((v) => String(v || "").trim());
const optionalText = z.unknown().transform((v) => (v ? String(v) : undefined));

const eventTypeSchema = z.preprocess(
  (value) => (value === undefined ? "message" : value),
  z.enum(MESSAGE_EVENT_TYPES),
);

const callbackBodySchema = metadataSchema.catch({}).pipe(
  z.object({
    conversation_id: trimmedText,
    session_id: trimmedText,
    content: trimmedText,
    tenant_id: z.unknown(),
    origin: z.string().nullish().catch(null),
    event_type: z.unknown().transform((value) => {
      const parsed = eventTypeSchema.safeParse(value);
      return parsed.success ? parsed.data : null;
    }),
    speaker: optionalText,
    idempotency_key: optionalText,
    external_message_id: optionalText,
    parliament_round: z.number().optional().catch(undefined),
    metadata: metadataSchema.catch({}),
  }),
);

export type CallbackBody = z.infer<typeof callbackBodySchema>;

/** Validate callback fields before resolving or updating a channel session. */
export function parseCallbackBody(raw: unknown): CallbackBody {
  return callbackBodySchema.parse(raw);
}
