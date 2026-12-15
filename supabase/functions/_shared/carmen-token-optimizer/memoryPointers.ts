import { aiEmbed } from "../ai.ts";
import { errorMessage } from "../error-message.ts";
import type { DbClient } from "../supabase-clients.ts";

export interface MemoryPointerHit {
  label: string;
  text: string;
}

/** Semantic pointer recall — replaces bulk 80+50 row scans. */
export async function fetchRelevantMemoryPointers(
  supabase: DbClient,
  tenantIds: Array<string>,
  queryText: string,
  limit = 8,
): Promise<Array<MemoryPointerHit>> {
  const q = String(queryText || "").trim();
  if (!q || !tenantIds.length) {
    return [];
  }

  try {
    const vec = await aiEmbed(q);
    if (!vec) {
      return [];
    }

    const primaryTenant = tenantIds[0];
    const { data, error } = await supabase.rpc("kb_match_pointers", {
      p_tenant_id: primaryTenant,
      p_query_embedding: JSON.stringify(vec),
      p_limit: limit,
    });
    if (error || !data?.length) {
      return [];
    }

    return data
      .map((row) => ({
        label:
          [row.category, row.subcategory].filter(Boolean).join("/") ||
          "pointer",
        text: [row.title, row.summary].filter(Boolean).join(": "),
      }))
      .filter((item) => item.text);
  } catch (e) {
    console.warn("[AGENT] semantic memory fetch failed:", errorMessage(e));

    return [];
  }
}
