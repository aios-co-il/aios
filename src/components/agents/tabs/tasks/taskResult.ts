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

const parallelOutcome = z.object({
  subtask: z.union([z.string(), z.number()]).transform(String),
  error: text,
  result: z
    .object({ success: z.boolean().optional() })
    .nullish()
    .catch(undefined),
});

const parallelOutcomes = z
  .array(z.unknown())
  .optional()
  .catch([])
  .transform((entries) =>
    (entries ?? []).flatMap((entry) => {
      const result = parallelOutcome.safeParse(entry);
      if (!result.success) {
        console.warn("Rejected parallel task outcome", {
          paths: result.error.issues.map((issue) => issue.path),
        });
        return [];
      }
      return [result.data];
    }),
  );

const taskResult = z
  .object({
    parallel_results: parallelOutcomes,
    output: text,
    last_output: text,
    error: text,
    tool_log: z.array(toolLog).optional().catch([]),
    tools: z.array(toolLog).optional().catch([]),
  })
  .catch({ parallel_results: [] });

/** Validated stored result fields used by task cards and generated-content previews. */
export function readTaskResult(value: unknown) {
  return taskResult.parse(value);
}
