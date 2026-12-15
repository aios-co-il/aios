import { z } from "zod";

const text = z.string().optional().catch(undefined);

const toolResult = z
  .object({
    success: z.boolean().optional().catch(undefined),
    image_url: text,
    title: text,
    content: text,
  })
  .catch({});

export type SocialPostResult = z.infer<typeof toolResult>;

const toolLog = z
  .object({ tool: text, name: text, result: toolResult.optional() })
  .catch({});

const taskResult = z
  .object({
    output: text,
    last_output: text,
    error: text,
    tool_log: z.array(toolLog).optional().catch([]),
    tools: z.array(toolLog).optional().catch([]),
  })
  .catch({});

/** Validated stored result fields used by task cards and generated-content previews. */
export function readTaskResult(value: unknown) {
  return taskResult.parse(value);
}
