import { z } from "npm:zod@3.25.76";

const toolArgumentsSchema = z.record(z.unknown());

/** Decode the dynamic argument envelope; each executor validates its own named tool schema. */
export function parseToolArguments(raw: unknown): Record<string, unknown> {
  try {
    return toolArgumentsSchema.parse(JSON.parse(String(raw || "{}")));
  } catch {
    console.warn("[AGENT] Invalid tool arguments; using an empty object");
    return toolArgumentsSchema.parse({});
  }
}
