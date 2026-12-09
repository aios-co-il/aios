import { toolInputObjectSchema } from "../../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  optionalToolNumberSchema,
} from "../../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../../tool-context.ts";
import { aiEmbed } from "../../../_shared/ai.ts";

/** Preserves the existing kb_search executor and side-effect order. */
export async function executeKbSearch(
  args: KbSearchArgs,
  context: ToolExecutionContext,
  embed: typeof aiEmbed = aiEmbed,
) {
  const input = kbSearchInputSchema.parse(args);

  const { supabase, tenantId, accessibleTenantIds } = context;

  // Try semantic via embedding; fall back to text ILIKE on title/summary
  try {
    const vec = await embed(input.query ?? "");
    if (vec) {
      const { data, error } = await supabase.rpc("kb_match_pointers", {
        p_tenant_id: tenantId,
        p_query_embedding: JSON.stringify(vec),
        p_category: input.category || undefined,
        p_since_days: input.since_days ?? undefined,
        p_limit: input.limit ?? 20,
      });
      if (error) {
        console.error("[kb-search] semantic query failed", error);
      }
      if (!error && data) {
        return { count: data.length, results: data, mode: "semantic" };
      }
    }
  } catch (error) {
    console.error(
      "[kb-search] semantic search failed; using text fallback",
      error,
    );
  }
  // Fallback text search
  // tenant-scope: text retrieval retains the caller-resolved tenant set used by the existing KB fallback (AIO-95).
  let q = supabase
    .from("carmen_memory_pointers")
    .select(
      "id, category, subcategory, path, entity_type, entity_id, title, summary, ref_date",
    )
    .in("tenant_id", accessibleTenantIds)
    .or(
      `title.ilike.%${input.query ?? ""}%,summary.ilike.%${input.query ?? ""}%`,
    );
  if (input.category) {
    q = q.eq("category", input.category ?? "");
  }
  if (input.since_days !== undefined) {
    q = q.gte(
      "ref_date",
      new Date(Date.now() - (input.since_days ?? 0) * 86400000).toISOString(),
    );
  }
  const { data, error } = await q
    .order("ref_date", { ascending: false, nullsFirst: false })
    .limit(input.limit ?? 20);
  if (error) {
    throw error;
  }
  return { count: data.length, results: data, mode: "text" };
}

type KbSearchArgs = {
  query: string;
  category?: string;
  since_days?: number;
  limit?: number;
};

/** Fields consumed by kbSearch; parse once before executing the tool. */
const kbSearchInputSchema = toolInputObjectSchema.pipe(
  z.object({
    query: optionalToolTextSchema,
    category: optionalToolTextSchema,
    since_days: optionalToolNumberSchema,
    limit: optionalToolNumberSchema,
  }),
);
