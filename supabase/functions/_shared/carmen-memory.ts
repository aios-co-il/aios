// Shared helpers for Carmen Memory Kingdom
import { aiEmbed } from "./ai.ts";
import type { TablesInsert } from "./database.types.ts";

// Embeddings via OpenAI (text-embedding-3-small, 1536 dims). Re-exported under
// the historical name so existing callers keep working.
export const embed = aiEmbed;

type PointerRow = TablesInsert<"carmen_memory_pointers">;

/** The slice of a Supabase client upsertPointer uses; typed and untyped clients both fit. */
type PointerWriter = {
  from(relation: "carmen_memory_pointers"): {
    upsert(
      values: PointerRow,
      options: { onConflict: string },
    ): PromiseLike<{ error: unknown }>;
  };
};

/** Persist the memory pointer for its tenant and source identity. */
export async function upsertPointer(
  supabase: PointerWriter,
  p: {
    tenant_id: string;
    category: string;
    subcategory?: string | null;
    path: string;
    entity_type: string;
    entity_id: string | null;
    title: string;
    summary?: string | null;
    ref_date?: string | null;
    importance?: number;
    metadata?: TablesInsert<"carmen_memory_pointers">["metadata"];
    withEmbedding?: boolean;
  },
) {
  // AIO-100: tenant-wide readers cannot enforce a chat line's changing audience.
  if (p.entity_type === "chat_message") {
    console.warn("[carmen-memory] excluded source-scoped chat pointer", {
      tenant_id: p.tenant_id,
    });
    return false;
  }

  const row: PointerRow = {
    tenant_id: p.tenant_id,
    category: p.category,
    subcategory: p.subcategory ?? null,
    path: p.path,
    entity_type: p.entity_type,
    entity_id: p.entity_id,
    title: p.title,
    // AIO-100: task notes have a narrower audience than the tenant-wide index.
    summary: p.entity_type === "task" ? null : (p.summary ?? null),
    ref_date: p.ref_date ?? null,
    importance: p.importance ?? 50,
    metadata: p.metadata ?? {},
  };
  if (p.entity_type === "task") {
    row.summary_embedding = null;
  }
  if (p.withEmbedding && row.summary) {
    const e = await embed(`${p.title}\n${row.summary}`);
    if (e) {
      row.summary_embedding = JSON.stringify(e);
    }
  }

  const { error } = await supabase.from("carmen_memory_pointers").upsert(row, {
    onConflict: "tenant_id,path,entity_type,entity_id,subcategory",
  });

  if (error) {
    console.warn("[carmen-memory] pointer write failed", {
      tenant_id: p.tenant_id,
      entity_type: p.entity_type,
    });
    return false;
  }

  return true;
}

/** Bound the text retained in a memory pointer. */
export function shortText(s: unknown, n = 240): string {
  if (!s) {
    return "";
  }

  const t = String(s).replace(/\s+/g, " ").trim();

  return t.length > n ? t.slice(0, n - 1) + "…" : t;
}
