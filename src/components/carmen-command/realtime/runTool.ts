import { z } from "zod";

const toolArgumentsSchema = z
  .object({
    question: z.string().catch(""),
    term: z.string().catch(""),
    spoken: z.string().catch(""),
  })
  .catch({ question: "", term: "", spoken: "" });

import type { RealtimeCallbacks } from "./realtimeTypes";

/**
 * Runs one of the session's tools (ask_carmen, save_pronunciation) and returns its output,
 * or null for a tool this client does not handle.
 */
export async function runTool(
  name: string,
  rawArgs: unknown,
  cb: RealtimeCallbacks,
): Promise<string | null> {
  let raw: unknown = {};
  try {
    raw = JSON.parse(String(rawArgs)) ?? {};
  } catch {
    console.warn("[realtime] malformed tool arguments", name);
  }
  const args = toolArgumentsSchema.parse(raw);
  if (name === "ask_carmen") {
    return cb.onToolCall(args.question);
  }
  if (name === "save_pronunciation") {
    return cb.onSavePronunciation(args.term, args.spoken);
  }
  return null;
}
