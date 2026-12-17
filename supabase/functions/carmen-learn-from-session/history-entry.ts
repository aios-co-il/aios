import { z } from "npm:zod@3.25.76";

const text = z.string().optional().catch(rejectedHistoryField);
const historyEntrySchema = z.object({
  role: text,
  direction: text,
  content: text,
  message: text,
  text,
});

export type HistoryEntry = z.infer<typeof historyEntrySchema>;

/** Validate the history text used to learn from a completed session. */
export function readHistoryEntry(raw: unknown): HistoryEntry {
  return historyEntrySchema.parse(raw);
}

/** Validate stored session history before exposing typed conversation entries. */
export function readHistory(value: unknown): Array<HistoryEntry> {
  if (value == null) {
    return [];
  }
  const parsed = z.array(historyEntrySchema).safeParse(value);
  if (!parsed.success) {
    console.warn("Rejected learning history", {
      paths: parsed.error.issues.map((issue) => issue.path),
    });
    throw new Error("Malformed learning history");
  }
  return parsed.data;
}

/** Record invalid field paths without exposing transcript content. */
function rejectedHistoryField(ctx: { error: z.ZodError }): undefined {
  console.warn("Rejected learning history field", {
    paths: ctx.error.issues.map((issue) => issue.path),
  });
  return undefined;
}
