import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { loadPulseCacheRows } from "./pulse-cache-rows.ts";
import { executorClient } from "./executor-client.test-fixture.ts";
import { tenantRowsFilter } from "../tool-execution/tenants.ts";

describe("loadPulseCacheRows", () => {
  it("pulse optional-column fallbacks precede deduplication and assignment", async () => {
    function missing(column: string) {
      return new Response(
        JSON.stringify({ message: `column ${column} does not exist` }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const fixture = executorClient(
      [
        missing("campaign_breakdown"),
        missing("last_client_call_at"),
        [
          {
            tenant_id: "t1",
            data_fresh_through: null,
            is_ecommerce: false,
            spend_7d: 0,
            lead_spend_7d: 0,
            ecommerce_spend_7d: 0,
            leads_7d: 0,
            cpl_7d: null,
            cpl_change_pct: null,
            purchases_7d: 0,
            revenue_7d: 0,
            roas_7d: null,
            roas_change_pct: null,
            source: "synced_crm",
            last_meta_change_at: null,
            last_meta_change_type: null,
            last_meta_change_actor: null,
            last_meta_change_object: null,
            meta_change_availability: null,
            agency_id: null,
            campaign_goal_mode: "leads",
            lead_goal_status: null,
            ecommerce_goal_status: null,
            agencies: null,
            client_id: "a",
            calculated_at: "2026-01-02",
            status: "healthy",
            flags: [],
            clients: { name: "Latest" },
          },
          {
            tenant_id: "t1",
            data_fresh_through: null,
            is_ecommerce: false,
            spend_7d: 0,
            lead_spend_7d: 0,
            ecommerce_spend_7d: 0,
            leads_7d: 0,
            cpl_7d: null,
            cpl_change_pct: null,
            purchases_7d: 0,
            revenue_7d: 0,
            roas_7d: null,
            roas_change_pct: null,
            source: "synced_crm",
            last_meta_change_at: null,
            last_meta_change_type: null,
            last_meta_change_actor: null,
            last_meta_change_object: null,
            meta_change_availability: null,
            agency_id: null,
            campaign_goal_mode: "leads",
            lead_goal_status: null,
            ecommerce_goal_status: null,
            agencies: null,
            client_id: "a",
            calculated_at: "2026-01-01",
            status: "critical",
            flags: [],
            clients: { name: "Old" },
          },
          {
            tenant_id: "t1",
            data_fresh_through: null,
            is_ecommerce: false,
            spend_7d: 0,
            lead_spend_7d: 0,
            ecommerce_spend_7d: 0,
            leads_7d: 0,
            cpl_7d: null,
            cpl_change_pct: null,
            purchases_7d: 0,
            revenue_7d: 0,
            roas_7d: null,
            roas_change_pct: null,
            source: "synced_crm",
            last_meta_change_at: null,
            last_meta_change_type: null,
            last_meta_change_actor: null,
            last_meta_change_object: null,
            meta_change_availability: null,
            agency_id: null,
            campaign_goal_mode: "leads",
            lead_goal_status: null,
            ecommerce_goal_status: null,
            agencies: null,
            clients: null,
            client_id: "b",
            calculated_at: "2026-01-02",
            status: "healthy",
            flags: [],
          },
        ],
        [{ client_id: "a" }],
      ],
      200,
      { callerCampaignerId: "staff" },
    );

    const rows = await loadPulseCacheRows({}, fixture.context);

    assertEquals(
      rows.map((row) => [row.client_id, row.client_name]),
      [["a", "Latest"]],
    );

    const queries = fixture.calls.map((call) => new URL(call.url));
    assertEquals(
      queries.slice(0, 3).map((url) => url.searchParams.get("or")),
      Array(3).fill("(tenant_id.in.(t1,shared))"),
    );

    const columns = queries
      .slice(0, 3)
      .map((url) => url.searchParams.get("select") || "");
    assertEquals(
      columns.map((select) => select.includes("campaign_breakdown")),
      [true, false, false],
    );
    assertEquals(
      columns.map((select) => select.includes("last_client_call_at")),
      [true, true, false],
    );
    assertEquals(queries[3].searchParams.get("campaigner_id"), "eq.staff");
  });

  it("a partner tenant's pulse rows are read only for the agencies it shares", async () => {
    const fixture = executorClient([[]], 200, {
      tenantId: "dmm",
      accessibleTenantIds: ["dmm"],
      tenantRowsFilter: tenantRowsFilter("dmm", [
        { sourceTenantId: "marketing-captain", agencyId: "dmm-mc" },
      ]),
      bypassCampaignerScope: true,
    });

    await loadPulseCacheRows({}, fixture.context);

    const query = new URL(fixture.calls[0].url).searchParams;
    assertEquals(query.get("tenant_id"), null);
    assertEquals(
      query.get("or"),
      "(tenant_id.eq.dmm,and(tenant_id.eq.marketing-captain,agency_id.in.(dmm-mc)))",
    );
  });
});
