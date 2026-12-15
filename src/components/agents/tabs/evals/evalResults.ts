import { z } from "zod";

const text = z.string().optional().catch(undefined);

const evalResult = z.object({
  input: text,
  expected: text,
  actual: text,
  reasoning: text,
  score: z.number().optional().catch(undefined),
  passed: z.boolean().catch(false),
});

/** Evaluation report rows expose concrete score, verdict and text fields. */
export function readEvalResults(value: unknown) {
  return z
    .array(z.unknown())
    .catch([])
    .parse(value)
    .flatMap((raw) => {
      const p = evalResult.safeParse(raw);

      return p.success ? [p.data] : [];
    });
}
