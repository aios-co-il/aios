import type { DbClient } from "../_shared/supabase-clients.ts";

/** Reserve this dispatcher tick's tenant slots using its existing stale-run cutoff. */
export function createTaskCapacityLimiter(
  supabase: DbClient,
  stuckCutoffIso: string,
) {
  const slots = new Map<string, number>();

  return takeSlot;

  /** Take one slot, retaining the default cap and unknown-tenant compatibility. */
  async function takeSlot(tenantId: string | null): Promise<boolean> {
    if (!tenantId) {
      return true;
    }
    if (!slots.has(tenantId)) {
      const [{ data: settings }, { count }] = await Promise.all([
        supabase
          .from("tenant_heartbeat_settings")
          .select("max_concurrent_tasks")
          .eq("tenant_id", tenantId)
          .maybeSingle(),
        supabase
          .from("agent_tasks")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", tenantId)
          .eq("status", "running")
          .gte("last_run", stuckCutoffIso),
      ]);
      const limit = Math.max(1, Number(settings?.max_concurrent_tasks) || 3);
      slots.set(tenantId, limit - (count ?? 0));
    }
    const left = slots.get(tenantId) ?? 0;
    if (left <= 0) {
      return false;
    }
    slots.set(tenantId, left - 1);
    return true;
  }
}
