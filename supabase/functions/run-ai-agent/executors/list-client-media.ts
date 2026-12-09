import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolNumberSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type ListClientMediaArgs = {
  client_id?: string;
  lead_id?: string;
  only_ad_ready?: boolean;
  tags?: Array<string>;
  limit?: number;
};

/** Preserves the existing list_client_media executor and side-effect order. */
export async function executeListClientMedia(
  args: ListClientMediaArgs,
  context: ToolExecutionContext,
) {
  const input = listClientMediaInputSchema.parse(args);

  const { supabase, tenantId } = context;

  let q = supabase
    .from("marketing_media_library")
    .select(
      "id, mime_type, file_size, ad_ready, caption, tags, created_at, client_id, lead_id",
    )
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(input.limit ?? 20);
  if (args.client_id) {
    q = q.eq("client_id", args.client_id);
  }
  if (args.lead_id) {
    q = q.eq("lead_id", args.lead_id);
  }
  if (args.only_ad_ready) {
    q = q.eq("ad_ready", true);
  }
  if (Array.isArray(args.tags) && args.tags.length) {
    q = q.contains("tags", args.tags);
  }
  const { data, error } = await q;
  if (error) {
    throw error;
  }
  return { count: data.length, media: data };
}

/** Fields consumed by listClientMedia; parse once before executing the tool. */
const listClientMediaInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
  }),
);
