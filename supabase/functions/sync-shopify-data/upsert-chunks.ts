import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const UPSERT_CHUNK = 50;

export async function upsertChunks(
  supabase: ReturnType<typeof createClient>,
  table: string,
  rows: Array<Record<string, unknown>>,
  onConflict: string,
) {
  for (let i = 0; i < rows.length; i += UPSERT_CHUNK) {
    const chunk = rows.slice(i, i + UPSERT_CHUNK);
    const { error } = await supabase.from(table).upsert(chunk, { onConflict });
    if (error) {
      throw error;
    }
  }
}
