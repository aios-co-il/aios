import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import type { ToolExecutionContext } from "../tool-context.ts";
import { resolveDevTaskActorUserId } from "../../_shared/dev-escalation-auth.ts";
import { findDuplicateDevTasks } from "../../_shared/dev-tasks.ts";
import { createDevTask } from "../../_shared/dev-tasks.ts";

type CreateDevTaskArgs = {
  source_conversation_id?: string;
  title: string;
  problem?: string;
  expected_behavior?: string;
  current_behavior?: string;
  scope?: string;
  affected_areas?: string;
  constraints?: string;
  acceptance_criteria?: string;
  base_branch?: string;
  environment?: string;
  requested_by?: string;
  priority?: "urgent" | "high" | "normal" | "low";
  assigned_agent?: "cursor" | "grok" | "manus" | "claude";
  dedup_of?: string;
  goal_id?: string;
  source_message?: string;
};

export async function executeCreateDevTask(
  args: CreateDevTaskArgs,
  context: ToolExecutionContext,
) {
  const input = createDevTaskInputSchema.parse(args);

  const {
    supabase,
    tenantId,
    callerCampaignerId,
    callerPhone,
    conversationId,
    approval,
    actorUserId,
    devEscalationTier,
  } = context;

  const brief = {
    title: input.title.trim(),
    problem: input.problem,
    expected_behavior: input.expected_behavior,
    current_behavior: input.current_behavior,
    scope: input.scope,
    affected_areas: input.affected_areas,
    constraints: input.constraints,
    acceptance_criteria: input.acceptance_criteria,
    base_branch: input.base_branch || "develop",
    environment: input.environment || "staging",
    requested_by: input.requested_by,
  };
  if (!brief.title) {
    throw new Error("title required");
  }
  const devActorId =
    actorUserId ||
    (await resolveDevTaskActorUserId(supabase, {
      tenantId,
      userId: actorUserId,
      campaignerId: callerCampaignerId || null,
      phone: callerPhone || null,
      devEscalationTier,
    }));
  const duplicates = await findDuplicateDevTasks(
    supabase,
    tenantId,
    brief.title,
  );
  const task = await createDevTask(supabase, {
    tenantId,
    brief,
    priority: input.priority,
    assignedAgent: input.assigned_agent || "cursor",
    requestedByUserId: devActorId,
    // In an AIOS chat a task belongs to this chat: only a yes here may approve it.
    sourceConversationId: approval.devTaskTurn?.appChatUser
      ? conversationId || null
      : input.source_conversation_id || conversationId || null,
    sourceMessage: input.source_message,
    dedupOf: input.dedup_of || null,
    actorUserId: devActorId,
    goalId: input.goal_id || null,
  });
  return { task, possible_duplicates: duplicates.slice(0, 5) };
}

const createDevTaskInputSchema = toolInputObjectSchema.pipe(
  z.object({
    title: z.string(),
    problem: z.string().optional(),
    expected_behavior: z.string().optional(),
    current_behavior: z.string().optional(),
    scope: z.string().optional(),
    affected_areas: z.string().optional(),
    constraints: z.string().optional(),
    acceptance_criteria: z.string().optional(),
    base_branch: z.string().optional(),
    environment: z.string().optional(),
    requested_by: z.string().optional(),
    priority: z.string().optional(),
    assigned_agent: z.string().optional(),
    source_conversation_id: z.string().optional(),
    source_message: z.string().optional(),
    dedup_of: z.string().optional(),
    goal_id: z.string().optional(),
  }),
);
