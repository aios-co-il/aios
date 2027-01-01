import { assertEquals } from "jsr:@std/assert@1";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import { loadRunTenantData } from "./load-run-tenant-data.ts";
import { NO_MEMORY } from "../../_shared/carmen/memory-gate.ts";
import type { RunState } from "./state.ts";

Deno.test(
  "a shared agency names the partner's agency but never loads the partner's memory",
  async () => {
    const fixture = executorClient([], 200, {}, undefined, (url) => {
      if (url.pathname.endsWith("/tenants")) {
        return { name: "DMM" };
      }
      if (url.pathname.endsWith("/agency_tenant_access")) {
        return [
          {
            agency_id: "dmm-mc",
            source_tenant_id: "marketing-captain",
            agencies: { name: "DMM-MC" },
            tenants: { name: "MarketingCaptain" },
          },
        ];
      }
      return [];
    });
    const run = {
      supabase: fixture.context.supabase,
      resolvedTenantId: "dmm",
      tokenOptimize: true,
      memoryReader: Promise.resolve(NO_MEMORY),
    } as unknown as RunState;

    await loadRunTenantData(run);

    assertEquals(
      run.sharedAgencies.map((agency) => agency.name),
      ["DMM-MC"],
    );
    assertEquals(run.memoryTenantIds, ["dmm"]);
  },
);

/** PostgREST answers 42703 when a select names a column tenants lacks. */
function tenantsRow(url: URL): unknown {
  const columns = (url.searchParams.get("select") ?? "").split(",");
  if (columns.some((column) => column.trim() !== "name")) {
    return new Response(
      JSON.stringify({
        code: "42703",
        message: "column tenants.type does not exist",
      }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }
  return { name: "DMM Agency" };
}

Deno.test("Carmen's context carries the organisation's real name", async () => {
  const fixture = executorClient([], 200, {}, undefined, (url) =>
    url.pathname.endsWith("/tenants") ? tenantsRow(url) : [],
  );
  const run = {
    supabase: fixture.context.supabase,
    resolvedTenantId: "dmm",
    tokenOptimize: true,
    memoryReader: Promise.resolve(NO_MEMORY),
  } as unknown as RunState;

  await loadRunTenantData(run);

  assertEquals(run.tenantName, "DMM Agency");
});
