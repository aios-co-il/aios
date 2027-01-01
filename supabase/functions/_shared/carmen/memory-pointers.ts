import { type MemoryReader, memorySearchArgs } from "./memory-gate.ts";
import { aiEmbed } from "../ai.ts";

export interface MemoryPointerHit {
  label: string;
  text: string;
}

/** Semantic pointer recall — replaces bulk 80+50 row scans. */
export async function fetchRelevantMemoryPointers(
  supabase: any,
  tenantIds: Array<string>,
  queryText: string,
  reader: MemoryReader,
  limit = 8,
): Promise<Array<MemoryPointerHit>> {
  const q = String(queryText || "").trim();
  if (!q || !tenantIds.length) {
    return [];
  }
  try {
    const vec = await aiEmbed(q, { paidBy: tenantIds[0] });
    if (!vec) {
      return [];
    }
    const primaryTenant = tenantIds[0];
    const { data, error } = await supabase.rpc("kb_match_pointers", {
      p_tenant_id: primaryTenant,
      p_query_embedding: vec,
      ...memorySearchArgs(reader),
      p_limit: limit,
    });
    if (error || !data?.length) {
      return [];
    }
    return data
      .map((row: any) => ({
        label:
          [row.category, row.subcategory].filter(Boolean).join("/") ||
          "pointer",
        text: [row.title, row.summary].filter(Boolean).join(": "),
      }))
      .filter((item: MemoryPointerHit) => item.text);
  } catch (e: any) {
    console.warn("[AGENT] semantic memory fetch failed:", e?.message);
    return [];
  }
}
