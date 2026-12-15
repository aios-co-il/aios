import { z } from "zod";

const text = z.string().optional().catch(undefined);

const executionResult = z.object({ error: text, pr_url: text }).catch({});

/** Validated fields returned by an approval execution. */
export function readExecutionResult(value: unknown) {
  return executionResult.parse(value);
}
