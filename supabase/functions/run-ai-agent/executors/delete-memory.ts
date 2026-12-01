import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

/** Preserves the existing delete_memory executor and side-effect order. */
export async function executeDeleteMemory(
  args: DeleteMemoryArgs,
  context: ToolExecutionContext,
) {
  const input = deleteMemoryInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  const { error } = await supabase
    .from("ai_memory")
    .delete()
    .in("tenant_id", accessibleTenantIds)
    .eq("key", input.key);
  if (error) {
    throw error;
  }
  return { deleted: true, key: input.key };
}

type DeleteMemoryArgs = { key: string };

/** Fields consumed by deleteMemory; parse once before executing the tool. */
const deleteMemoryInputSchema = toolInputObjectSchema.pipe(
  z.object({
    key: optionalToolTextSchema.pipe(
      z.string({ required_error: "key is required" }),
    ),
  }),
);
