import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  jsonPayloadSchema,
} from "../tool-input-schemas.ts";
import type { UnifiedGoalCreateArgs } from "../../_shared/goal-execution.ts";

import type { ToolExecutionContext } from "../tool-context.ts";
import { findDuplicateGoals } from "../../_shared/goal-execution.ts";
import { createUnifiedGoal } from "../../_shared/goal-execution.ts";
import { addGoalMilestone } from "../../_shared/goal-execution.ts";

type CreateExecutionGoalArgs = {
  constraints?: UnifiedGoalCreateArgs["constraints"];
  scope?: UnifiedGoalCreateArgs["scope"];
  title: string;
  description?: string;
  due_date?: string;
  priority?: "urgent" | "high" | "normal" | "low";
  completion_criteria?: string;
  next_action?: string;
  autonomous?: boolean;
  objective?: string;
  risk_level?:
    "READ" | "SAFE_WRITE" | "REVERSIBLE" | "PRODUCTION" | "DESTRUCTIVE";
  success_criteria?: Array<{
    key?: string;
    description: string;
    required?: boolean;
  }>;
  milestones?: Array<{
    title: string;
    description?: string;
    due_date?: string;
  }>;
};

export async function executeCreateExecutionGoal(
  args: CreateExecutionGoalArgs,
  context: ToolExecutionContext,
) {
  const input = createExecutionGoalInputSchema.parse(args);

  const { name, supabase, tenantId, actorUserId } = context;

  const title = String(args.title || "").trim();
  if (!title) {
    throw new Error("title required");
  }
  const autonomous = name === "create_autonomous_goal" || !!args.autonomous;
  const duplicates = await findDuplicateGoals(supabase, tenantId, title);
  const { goal, criteria } = await createUnifiedGoal(supabase, {
    tenantId,
    title,
    description: input.description,
    dueDate: input.due_date,
    priority: input.priority,
    completionCriteria: input.completion_criteria,
    nextAction: input.next_action,
    ownerUserId: actorUserId,
    actorUserId,
    autonomous,
    objective: input.objective,
    constraints: input.constraints,
    scope: input.scope,
    riskLevel: input.risk_level,
    successCriteria: successCriterionArgs(args.success_criteria),
  });
  if (!autonomous && Array.isArray(args.milestones)) {
    for (const [i, entry] of args.milestones.entries()) {
      const m = goalMilestoneInputSchema.parse(entry);
      if (m.title) {
        await addGoalMilestone(supabase, {
          tenantId,
          goalId: goal.id,
          title: String(m.title),
          description: m.description,
          dueDate: m.due_date,
          sortOrder: i,
          actorUserId,
        });
      }
    }
  }
  return { goal, criteria, possible_duplicates: duplicates.slice(0, 5) };
}

const createExecutionGoalInputSchema = toolInputObjectSchema.pipe(
  z.object({
    description: optionalToolTextSchema,
    due_date: optionalToolTextSchema,
    priority: optionalToolTextSchema,
    completion_criteria: optionalToolTextSchema,
    next_action: optionalToolTextSchema,
    objective: optionalToolTextSchema,
    constraints: z.record(jsonPayloadSchema).optional().catch(undefined),
    scope: z.record(jsonPayloadSchema).optional().catch(undefined),
    risk_level: optionalToolTextSchema,
  }),
);

const goalMilestoneInputSchema = toolInputObjectSchema.pipe(
  z.object({
    title: z.unknown().optional(),
    description: optionalToolTextSchema,
    due_date: optionalToolTextSchema,
  }),
);

/** LLM-supplied success criterion; extra fields (e.g. verification_config) are kept as sent. */
const successCriterionArgSchema = z
  .object({
    key: z.string().optional(),
    description: z.string(),
    required: z.boolean().optional(),
    verification_type: z.string().optional(),
    evidence_required: z.string().optional(),
  })
  .passthrough();

type SuccessCriterionArg = z.infer<typeof successCriterionArgSchema>;

const argListSchema = z.array(z.unknown()).optional().catch(undefined);

/** Valid criteria of an LLM-supplied list; a missing or non-array value stays undefined. */
export function successCriterionArgs(
  value: unknown,
): Array<SuccessCriterionArg> | undefined {
  return argListSchema.parse(value)?.flatMap((entry) => {
    const criterion = successCriterionArgSchema.safeParse(entry);
    return criterion.success ? [criterion.data] : [];
  });
}
