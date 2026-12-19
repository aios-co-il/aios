import { z } from "npm:zod@3.25.76";
import { readClaudeToolArguments } from "./tools/input.ts";

/** Expose the JSON-RPC fields while retaining the method's original value. */
export function readClaudeRequest(value: unknown) {
  const parsed = envelope.parse(value);
  const params = parameters.parse(parsed.params);

  return {
    id: parsed.id,
    method: parsed.method,
    params: {
      name: params.name,
      arguments: readClaudeToolArguments(params.arguments),
    },
  };
}

const envelope = z
  .object({
    id: z.unknown().optional(),
    method: z.unknown().optional(),
    params: z.unknown().optional(),
  })
  .catch({});

const parameters = z
  .object({ name: z.unknown().optional(), arguments: z.unknown().optional() })
  .catch({});
