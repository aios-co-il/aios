import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  toolStringListSchema,
} from "../tool-input-schemas.ts";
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

  const { supabase, tenantId, userId, agentId, waNotify } = context;

  if (!args.title || !args.prompt) {
    throw new Error("title and prompt are required");
  }
  return await spawnSubagent(supabase, {
    parentAgentId: agentId || null,
    tenantId,
    title: args.title,
    prompt: args.prompt,
    taskMode: input.task_mode || "background",
    taskSkills: Array.isArray(input.task_skills)
      ? input.task_skills
      : undefined,
    priority: typeof args.priority === "number" ? args.priority : undefined,
    createdBy: userId !== "system" ? userId : null,
    // When the caller is on WhatsApp, propagate the chat target so the
    // subagent can deliver its final result back to the same WA chat
    // instead of dying silently.
    notify: subagentNotify(waNotify),
  });
}

/** Fields consumed by delegateToSubagent; parse once before executing the tool. */
const delegateToSubagentInputSchema = toolInputObjectSchema.pipe(
  z.object({
    task_mode: optionalToolTextSchema,
    task_skills: toolStringListSchema,
  }),
);
