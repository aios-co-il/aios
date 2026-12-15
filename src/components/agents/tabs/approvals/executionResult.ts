import { z } from "zod";

const text = z
  .string()
  .nullish()
  .transform((value) => value ?? undefined)
  .catch((ctx) => {
    console.warn("Rejected approval display field", {
      paths: ctx.error.issues.map((issue) => issue.path),
    });
    return undefined;
  });

const executionResult = z.object({ error: text, pr_url: text }).catch((ctx) => {
  if (ctx.input != null) {
    console.warn("Rejected approval result", {
      paths: ctx.error.issues.map((issue) => issue.path),
    });
  }
  return {};
});

/** Validated fields returned by an approval execution. */
export function readExecutionResult(value: unknown) {
  return executionResult.parse(value);
}
