import { supabase } from "@/integrations/supabase/client";
import type { Json, TablesUpdate } from "@/integrations/supabase/types";

const ATTEMPTS = 3;

/** The row's settings as they are now, and when it was last written. */
async function readCurrent(tenantId: string, id: string) {
  const { data, error } = await supabase
    .from("tenant_integrations")
    .select("settings, updated_at")
    .eq("id", id)
    .eq("tenant_id", tenantId)
    .single();
  if (error) {
    throw error;
  }
  const { settings } = data;
  const saved: Record<string, Json | undefined> =
    settings && typeof settings === "object" && !Array.isArray(settings)
      ? settings
      : {};
  return { saved, updatedAt: data.updated_at };
}

/**
 * Changes only the named fields of the org's saved `llm` settings (the keys form and the speech
 * switch share the row). The write holds only if nobody wrote the row since it was read;
 * otherwise it is read again, so neither overwrites what the other saved.
 */
export async function updateLlmSettings(
  tenantId: string,
  id: string,
  changes: Record<string, string>,
  columns: Omit<TablesUpdate<"tenant_integrations">, "settings"> = {},
) {
  let current = await readCurrent(tenantId, id);
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const { data, error } = await supabase
      .from("tenant_integrations")
      .update({ ...columns, settings: { ...current.saved, ...changes } })
      .eq("id", id)
      .eq("tenant_id", tenantId)
      .eq("updated_at", current.updatedAt)
      .select("id");
    if (error) {
      throw error;
    }
    if (data.length) {
      return;
    }
    const latest = await readCurrent(tenantId, id);
    if (latest.updatedAt === current.updatedAt) {
      throw new Error("רק מי ששמר את המפתחות יכול לשנות אותם");
    }
    current = latest;
  }
  throw new Error("מישהו אחר שומר עכשיו, כדאי לנסות שוב");
}
