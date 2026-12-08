import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { getAccessibleTenantIds } from "./tenants.ts";
import { getSharedAgencyGrants } from "./tenants.ts";
import { tenantRowsFilter } from "./tenants.ts";

const DMM = "6ad8f321-25db-4a04-8e44-e57a7c8961b2";
const MARKETING_CAPTAIN = "2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019";

/** A client whose every read returns one DMM-MC share from MarketingCaptain to DMM. */
function sharingDb(): DbClient {
  const share = {
    data: [{ source_tenant_id: MARKETING_CAPTAIN, agency_id: "dmm-mc" }],
    error: null,
  };
  const chain: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_target, prop) =>
        prop === "then"
          ? (resolve: (value: unknown) => void) => resolve(share)
          : () => chain,
    },
  );
  return { from: () => chain } as unknown as DbClient;
}

Deno.test(
  "a shared agency does not open the partner tenant to unscoped tools",
  async () => {
    assertEquals(await getAccessibleTenantIds(sharingDb(), DMM), [DMM]);
  },
);

Deno.test("a share grants its one agency of the partner tenant", async () => {
  assertEquals(await getSharedAgencyGrants(sharingDb(), DMM), [
    { sourceTenantId: MARKETING_CAPTAIN, agencyId: "dmm-mc" },
  ]);
});

Deno.test("the tenant-rows filter keeps a partner's other agencies out", () => {
  assertEquals(
    tenantRowsFilter(DMM, [
      { sourceTenantId: MARKETING_CAPTAIN, agencyId: "dmm-mc" },
    ]),
    `tenant_id.eq.${DMM},and(tenant_id.eq.${MARKETING_CAPTAIN},agency_id.in.(dmm-mc))`,
  );
  assertEquals(tenantRowsFilter(DMM, []), `tenant_id.eq.${DMM}`);
});
