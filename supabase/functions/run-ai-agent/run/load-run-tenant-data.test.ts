import { assertEquals } from "jsr:@std/assert@1";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import { loadRunTenantData } from "./load-run-tenant-data.ts";
import type { RunState } from "./state.ts";

Deno.test(
  "a shared agency names the partner's agency but never loads the partner's memory",
  async () => {
    const fixture = executorClient([], 200, {}, undefined, (url) => {
      if (url.pathname.endsWith("/tenants")) {
        return { name: "DMM", type: "agency" };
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
    } as unknown as RunState;

    await loadRunTenantData(run);

    assertEquals(
      run.sharedAgencies.map((agency) => agency.name),
      ["DMM-MC"],
    );
    assertEquals(run.memoryTenantIds, ["dmm"]);
  },
);
