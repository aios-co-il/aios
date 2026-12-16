import { z } from "npm:zod@3.25.76";

/** Normalize the extracted session task name before storing it in memory. */
export function normalizeTaskType(raw?: string | null): string {
  const t = (raw || "other")
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  const allowed = new Set([
    "bugfix",
    "feature",
    "qa",
    "ops",
    "access",
    "campaign",
    "creative",
    "memory",
    "council",
    "other",
  ]);

  return allowed.has(t) ? t : t || "other";
}

const insightSchema = z
  .object({
    what_worked: z.array(
      z.object({ observation: z.string(), example: z.string().optional() }),
    ),
    what_failed: z.array(
      z.object({
        observation: z.string(),
        example: z.string().optional(),
        reason: z.string().optional(),
      }),
    ),
    facts: z.array(
      z.object({
        entity_type: z.string().optional(),
        entity_id: z.string().optional(),
        fact: z.string(),
      }),
    ),
    explicit_instructions: z.array(z.object({ instruction: z.string() })),
    style_preferences: z.array(z.object({ preference: z.string() })),
    session_summary: z.string(),
    quality_score: z.number().finite(),
    task_type: z
      .string()
      .default("other")
      .catch((ctx) => {
        console.warn("[carmen-learn] rejected optional task type", {
          paths: ctx.error.issues.map((issue) => issue.path),
        });
        return "other";
      })
      .transform(normalizeTaskType),
  })
  .transform((insight) => ({
    ...insight,
    facts: insight.facts.map((fact, source_index) => ({
      ...fact,
      source_index,
    })),
  }));

export type Insight = z.infer<typeof insightSchema> & {
  excluded_facts: number;
};

/** Validate model insights before any episode or pointer is persisted. */
export function readInsight(value: unknown): Insight | null {
  const result = insightSchema.safeParse(value);
  if (!result.success) {
    console.warn("[carmen-learn] rejected model insight", {
      paths: result.error.issues.map((issue) => issue.path),
    });
    return null;
  }

  const facts = result.data.facts.filter(
    (fact) =>
      fact.entity_type !== "chat_message" && fact.entity_type !== "task",
  );
  const excluded_facts = result.data.facts.length - facts.length;
  if (excluded_facts) {
    console.warn("[carmen-learn] excluded source-scoped facts", {
      count: excluded_facts,
    });
  }
  return { ...result.data, facts, excluded_facts };
}
