import { z } from "npm:zod@3.25.76";

/** Decode and validate a caller's request without exposing rejected contents. */
export async function readParliamentBody(
  req: Request,
): Promise<ParliamentRequest | null> {
  try {
    return readParliamentRequest(await req.json());
  } catch {
    console.warn("[run-agent-parliament] invalid request");
    return null;
  }
}

const optionalText = z
  .string()
  .nullish()
  .transform((value) => value ?? undefined);

const parliamentRequestSchema = z.object({
  tenant_id: optionalText,
  action: optionalText,
  conversation_id: optionalText,
  provider: optionalText,
  content: optionalText,
  question: optionalText,
  goal: optionalText,
  brain_route_id: optionalText,
  idempotency_key: optionalText,
  conversation_history: z.unknown(),
});

/** Validated fields consumed by the parliament handler. */
export type ParliamentRequest = z.infer<typeof parliamentRequestSchema>;

/** Validate nullable textual request fields before routing, retaining null as absence. */
export function readParliamentRequest(raw: unknown): ParliamentRequest {
  return parliamentRequestSchema.parse(raw);
}

const historyMessageSchema = z.object({
  role: z.string(),
  content: z
    .string()
    .nullish()
    .transform((value) => value ?? ""),
});

export type HistoryMessage = z.infer<typeof historyMessageSchema>;

/** Object entries of conversation_history as role/content text, the way the direct prompt renders them. */
export function readHistory(value: unknown): Array<HistoryMessage> {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.slice(-12).flatMap((item) => {
    const parsed = historyMessageSchema.safeParse(item);

    if (!parsed.success) {
      console.warn("[run-agent-parliament] skipped malformed history entry");
      return [];
    }

    return [parsed.data];
  });
}
