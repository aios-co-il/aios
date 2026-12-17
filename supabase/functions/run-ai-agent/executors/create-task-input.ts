import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
  optionalToolNumberSchema,
} from "../tool-input-schemas.ts";

/** Fields consumed by createTask; parse once before executing the tool. */
export const createTaskInputSchema = toolInputObjectSchema.pipe(
  z.object({
    client_id: optionalToolTextSchema,
    campaigner_id: optionalToolTextSchema,
    title: optionalToolTextSchema.pipe(
      z.string({ required_error: "title is required" }),
    ),
    priority: optionalToolNumberSchema,
    lead_id: optionalToolTextSchema,
    due_date: optionalToolTextSchema,
    due_time: optionalToolTextSchema,
    notes: optionalToolTextSchema,
    duration_minutes: optionalToolNumberSchema,
  }),
);
