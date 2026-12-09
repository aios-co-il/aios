import { toolInputObjectSchema } from "../../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolNumberSchema } from "../../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../../tool-context.ts";

/** Preserves the existing kb_list_folder executor and side-effect order. */
export async function executeKbListFolder(
  args: KbListFolderArgs,
  context: ToolExecutionContext,
) {
  const input = kbListFolderInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  // tenant-scope: KB pointer listing retains the caller-resolved tenant set for accessible memory metadata (AIO-95).
  let q = supabase
    .from("carmen_memory_pointers")
    .select(
      "id, category, subcategory, path, entity_type, entity_id, title, summary, ref_date, importance",
    )
    .in("tenant_id", accessibleTenantIds);
  if (args.category) {
    q = q.eq("category", args.category);
  }
  if (args.subcategory) {
    q = q.eq("subcategory", args.subcategory);
  }
  if (args.path_prefix) {
    q = q.like("path", `${args.path_prefix}%`);
  }
  const { data, error } = await q
    .order("ref_date", { ascending: false, nullsFirst: false })
    .limit(input.limit ?? 50);
  if (error) {
    throw error;
  }
  return { count: data.length, pointers: data };
}

type KbListFolderArgs = {
  category?: "clients" | "team" | "messages" | "conversations" | "system_map";
  subcategory?: string;
  path_prefix?: string;
  limit?: number;
};

/** Fields consumed by kbListFolder; parse once before executing the tool. */
const kbListFolderInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
  }),
);
