import { memoryFilter } from "../../_shared/carmen/memory-gate.ts";
import type { RosterRow } from "./contracts.ts";
import type { RunState } from "./state.ts";

type SharedAgencyAccessRow = {
  agency_id: string;
  source_tenant_id: string;
  agencies: { name: string } | null;
  tenants: { name: string } | null;
};

export async function loadRunTenantData(
  run: RunState,
): Promise<Response | string | void> {
  let tenantRes;
  [tenantRes, run.agenciesRes, run.statsRes, run.memoryRes, run.teamRosterRes] =
    await Promise.all([
      run.supabase
        .from("tenants")
        .select("name")
        .eq("id", run.resolvedTenantId)
        .single(),
      run.supabase
        .from("agencies")
        .select("id, name, tenant_id")
        .eq("tenant_id", run.resolvedTenantId)
        .order("name")
        .limit(50),
      Promise.all([
        // leads: rows needed for the per-status breakdown (status column only).
        run.supabase
          .from("leads")
          .select("status", { count: "exact", head: false })
          .eq("tenant_id", run.resolvedTenantId),
        // clients/tasks: only the count is used — head:true skips row payloads.
        run.supabase
          .from("clients")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", run.resolvedTenantId),
        run.supabase
          .from("tasks")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", run.resolvedTenantId)
          .eq("status", "open"),
      ]),
      readTaughtMemory(run),
      run.tokenOptimize
        ? Promise.resolve({ data: [] as Array<RosterRow> })
        : run.supabase
            .from("campaigners")
            .select("id, full_name, phone, email, role")
            .eq("tenant_id", run.resolvedTenantId)
            .order("full_name")
            .limit(50),
    ]);
  if (tenantRes.error) {
    console.error(
      "[run-ai-agent] tenant name load failed",
      run.resolvedTenantId,
      tenantRes.error,
    );
  }
  run.tenantName = tenantRes.data?.name || "הארגון";
  // Resolve shared agencies from other tenants accessible to us
  const { data: sharedAccess } = await run.supabase
    .from("agency_tenant_access")
    .select(
      "agency_id, source_tenant_id, agencies(name), tenants:source_tenant_id(name)",
    )
    .eq("accessing_tenant_id", run.resolvedTenantId)
    .returns<Array<SharedAgencyAccessRow>>();
  run.sharedAgencies = (sharedAccess || []).map((s) => ({
    id: s.agency_id,
    name: s.agencies?.name || "agency",
    source_tenant_id: s.source_tenant_id,
    source_tenant_name: s.tenants?.name || "other-tenant",
  }));
  // Memory belongs to its tenant: a shared agency never opens the partner's memory.
  run.memoryTenantIds = [run.resolvedTenantId];
}

/** What people taught Carmen, as far as the caller may be told it. */
async function readTaughtMemory(run: RunState) {
  const reader = await run.memoryReader;
  const query = run.supabase
    .from("ai_memory")
    .select("key, content, category")
    .eq("tenant_id", run.resolvedTenantId)
    .or(memoryFilter(reader))
    .order("updated_at", { ascending: false });
  return run.tokenOptimize
    ? await query.eq("category", "instructions").limit(25)
    : await query.limit(30);
}
