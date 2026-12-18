import { z } from "zod";

const text = z.string().nullish().catch(rejectedMetadata);
const number = z.number().nullish().catch(rejectedMetadata);
const strings = z.array(z.string()).nullish().catch(rejectedMetadata);

const metadataSchema = z
  .object({
    source: text,
    key: text,
    user_id: text,
    surface: text,
    trigger: text,
    session_id: text,
    task_type: text,
    task_status: text,
    table_name: text,
    sender: text,
    kind: text,
    client_id: text,
    lead_id: text,
    group_id: text,
    sender_phone: text,
    direction: text,
    channel: text,
    agency_id: text,
    status: text,
    mood_status: text,
    campaigner_id: text,
    source_table: text,
    tools_used: strings,
    topic_tags: strings,
    access_count: number,
    message_count: number,
    active: z.boolean().nullish().catch(rejectedMetadata),
    participants: z
      .object({
        phone: text,
        caller_phone: text,
        sender_name: text,
        chat_id: text,
      })
      .nullish()
      .catch(rejectedMetadata),
  })
  .catch((ctx) => {
    if (ctx.input != null) {
      rejectedMetadata(ctx);
    }
    return {};
  });

export type MemoryMetadata = z.infer<typeof metadataSchema>;

/** Expose the metadata fields written by memory indexing and session learning. */
export function readMemoryMetadata(value: unknown): MemoryMetadata {
  return metadataSchema.parse(value);
}

/** Record rejected field paths without retaining private metadata values. */
function rejectedMetadata(ctx: { error: z.ZodError }): undefined {
  console.warn("Rejected memory metadata", {
    paths: ctx.error.issues.map((issue) => issue.path),
  });
  return undefined;
}
