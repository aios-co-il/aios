import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { toolStringListSchema } from "../tool-input-schemas.ts";
import { subagentNotify } from "./subagent-notify.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { spawnSubagent } from "../../_shared/subagent.ts";

type DelegateToSubagentArgs = {
  title: string;
  prompt: string;
  task_mode?:
    | "analyst"
    | "sales"
    | "support"
    | "copywriting"
    | "scheduler"
    | "onboarding";
  task_skills?: Array<string>;
  priority?: number;
};

export async function executeDelegateToSubagent(
  args: DelegateToSubagentArgs,
  context: ToolExecutionContext,
) {
  const input = delegateToSubagentInputSchema.parse(args);

  const { supabase, tenantId, actorUserId, agentId, waNotify } = context;

  if (!input.title || !input.prompt) {
    throw new Error("title and prompt are required");
  }
  return await spawnSubagent(supabase, {
    parentAgentId: agentId || null,
    tenantId,
    title: input.title,
    prompt: input.prompt,
    taskMode: input.task_mode || "background",
    taskSkills: Array.isArray(input.task_skills)
      ? input.task_skills
      : undefined,
    priority: typeof args.priority === "number" ? args.priority : undefined,
    createdBy: actorUserId,
    // When the caller is on WhatsApp, propagate the chat target so the
    // subagent can deliver its final result back to the same WA chat
    // instead of dying silently.
    notify: subagentNotify(waNotify),
  });
}

const delegateToSubagentInputSchema = toolInputObjectSchema.pipe(
  z.object({
    title: z.string(),
    prompt: z.string(),
    task_mode: z.string().optional(),
    task_skills: toolStringListSchema,
  }),
);
