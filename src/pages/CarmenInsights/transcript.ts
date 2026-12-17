import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";

const renderableSchema = z
  .union([z.string(), z.number(), z.boolean(), z.null()])
  .optional()
  .catch(undefined);

const transcriptEntrySchema = z
  .object({
    role: renderableSchema,
    direction: renderableSchema,
    content: renderableSchema,
    message: renderableSchema,
    text: renderableSchema,
  })
  .catch({});

const transcriptSchema = z.array(transcriptEntrySchema).catch([]);

export type TranscriptLine = {
  fromAssistant: boolean;
  speaker: z.infer<typeof renderableSchema>;
  text: z.infer<typeof renderableSchema>;
};

/**
 * Reads a WhatsApp session transcript for display. Nested objects are not
 * renderable and are dropped; non-object entries become empty lines.
 */
export function toTranscriptLines(
  value: Json | null | undefined,
): Array<TranscriptLine> {
  return transcriptSchema.parse(value).map((m) => ({
    fromAssistant: m.role === "assistant" || m.direction === "outbound",
    speaker: m.role || m.direction,
    text: m.content || m.message || m.text,
  }));
}
