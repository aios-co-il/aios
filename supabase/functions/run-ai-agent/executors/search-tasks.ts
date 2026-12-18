import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  toolInputObjectSchema,
} from "../tool-input-schemas.ts";
import { Constants } from "../../_shared/database.types.ts";
import type { SearchTasksArgs } from "./task-queries.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

/** Preserves the existing search_tasks executor and side-effect order. */
export async function executeSearchTasks(
  args: SearchTasksArgs,
  context: ToolExecutionContext,
) {
  const input = searchTasksInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  let query = supabase
    .from("tasks")
    .select(
      "id, title, status, priority, due_date, due_time, notes, duration_minutes, clients(name), leads(company_name), campaigners(full_name)",
    )
    .in("tenant_id", accessibleTenantIds)
    .ilike("title", `%${input.search_term}%`)
    .order("created_at", { ascending: false })
    .limit(10);
  const filterValue = input.status;
  if (filterValue) {
    query = query.eq("status", filterValue);
  }
  if (input.client_id) {
    query = query.eq("client_id", input.client_id);
  }
  const { data, error } = await query;
  if (error) {
    throw error;
  }
  return {
    count: data.length,
    tasks: data.map((t) => ({
      ...t,
      client_name: t.clients?.name,
      lead_name: t.leads?.company_name,
      campaigner_name: t.campaigners?.full_name,
    })),
  };
}

/** Fields consumed by searchTasks; parse once before executing the tool. */
const searchTasksInputSchema = toolInputObjectSchema.pipe(
  z.object({
    search_term: optionalToolTextSchema.pipe(
      z.string({ required_error: "search_term is required" }),
    ),
    client_id: optionalToolTextSchema,
    status: z.preprocess(
      (value) => value || undefined,
      z.enum(Constants.public.Enums.task_status).optional(),
    ),
  }),
);
