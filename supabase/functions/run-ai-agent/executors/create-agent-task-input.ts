import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  optionalToolNumberSchema,
  toolStringListSchema,
} from "../tool-input-schemas.ts";

/** Fields consumed by createAgentTask; parse once before executing the tool. */
export const createAgentTaskInputSchema = toolInputObjectSchema.pipe(
  z.object({
    task_skills: toolStringListSchema,
    title: optionalToolTextSchema.pipe(
      z.string({ required_error: "title is required" }),
    ),
    description: optionalToolTextSchema,
    agent_id: optionalToolTextSchema,
    priority: optionalToolNumberSchema,
    schedule_type: z
      .enum(["once", "daily", "weekly"])
      .optional()
      .catch(undefined),
    scheduled_at: optionalToolTextSchema,
    cron_expression: optionalToolTextSchema,
  }),
);
