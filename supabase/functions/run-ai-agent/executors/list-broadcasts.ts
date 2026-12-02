import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolNumberSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

/** Preserves the existing list_broadcasts executor and side-effect order. */
export async function executeListBroadcasts(
  args: ListBroadcastsArgs,
  context: ToolExecutionContext,
) {
  const input = listBroadcastsInputSchema.parse(args);

  const { supabase, tenantId } = context;

  let q = supabase
    .from("broadcasts")
    .select(
      "id, name, channel, status, scheduled_at, stats, created_at, body_text",
    )
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(input.limit ?? 20);
  if (args.status) {
    q = q.eq("status", args.status);
  }
  const { data, error } = await q;
  if (error) {
    throw error;
  }
  return { count: data.length, broadcasts: data };
}

type ListBroadcastsArgs = {
  status?:
    | "draft"
    | "scheduled"
    | "sending"
    | "sent"
    | "paused"
    | "failed"
    | "canceled";
  limit?: number;
};

/** Fields consumed by listBroadcasts; parse once before executing the tool. */
const listBroadcastsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
  }),
);
