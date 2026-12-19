import { z } from "npm:zod@3.25.76";

/** Read only the supported tool fields; each handler retains its text coercion. */
export function readClaudeToolArguments(value: unknown): ClaudeToolArguments {
  return toolArguments.parse(value);
}

const toolArguments = z
  .object({
    request: z.unknown().optional(),
    task: z.unknown().optional(),
    context: z.unknown().optional(),
    branch: z.unknown().optional(),
  })
  .catch({});

export type ClaudeToolArguments = z.infer<typeof toolArguments>;
