import { assertEquals } from "jsr:@std/assert@1";

import { fakeDb } from "../pulse-db.test-fixture.ts";
import { loadTenantAgencies } from "./agencies.ts";
import { loadLatestClientCalls } from "./client-calls.ts";
import { loadActiveClients } from "./clients.ts";
import { loadCriticalIssues } from "./critical-issues.ts";
import { loadOnboardingClients } from "./onboarding.ts";
import { loadClientReportTables } from "./report-tables.ts";

const NONE = "00000000-0000-0000-0000-000000000000";

const tables = {
  agencies: [
    { id: "a1", tenant_id: "t1" },
    { id: "a9", tenant_id: "t9" },
  ],
  agency_tenant_access: [
    { agency_id: "a2", source_tenant_id: "t2", accessing_tenant_id: "t1" },
    { agency_id: "a1", source_tenant_id: null, accessing_tenant_id: "t1" },
  ],
  clients: [
    {
      id: "c1",
      name: "A",
      agency_id: "a1",
      status: "active",
      services: ["ppc_meta"],
    },
    {
      id: "c2",
      name: "B",
      agency_id: "a2",
      status: "onboarding",
      agencies: { name: "Ag" },
    },
    { id: "c3", name: "C", agency_id: "a9", status: "active" },
  ],
  client_onboarding: [
    { client_id: "c2", status: "kickoff", updated_at: "2" },
    { client_id: "c2", status: "older", updated_at: "1" },
  ],
  tasks: [
    { client_id: "c2", title: "x", status: "open" },
    { client_id: "c2", title: "y", status: "done" },
  ],
  crm_tables: [
    {
      id: "r1",
      client_id: "c1",
      integration_type: "facebook_insights",
      category: "ppc_meta",
      campaign_active: true,
    },
    {
      id: "r2",
      client_id: "c1",
      integration_type: "facebook_insights",
      category: "ppc_meta",
      campaign_active: false,
    },
    {
      id: "r3",
      client_id: "c1",
      integration_type: "google_ads",
      category: "ppc_google",
      campaign_active: true,
    },
  ],
  campaign_alerts: [
    {
      tenant_id: "t2",
      client_id: "c1",
      alert_type: "campaign_paused",
      severity: "high",
      resolved_at: null,
    },
  ],
};

/** The ids of c1's tables in a split map. */
function ids(m: Map<string, Array<{ id: string }>>): Array<string> {
  return (m.get("c1") || []).map((t) => t.id);
}

Deno.test(
  "loadTenantAgencies joins own and shared agencies and their alert tenants",
  async () => {
    assertEquals(await loadTenantAgencies(fakeDb(tables), "t1"), {
      agencyIds: ["a1", "a2"],
      alertTenantIds: ["t1", "t2"],
    });
    assertEquals(
      await loadTenantAgencies(
        fakeDb(tables, { failing: { agency_tenant_access: "no" } }),
        "t1",
      ),
      { error: "no" },
    );
  },
);

Deno.test(
  "clients and onboarding read the org's agencies, or none",
  async () => {
    const db = fakeDb(tables);
    const active = await loadActiveClients(db, ["a1", "a2"]);
    const onboarding = await loadOnboardingClients(db, ["a1", "a2"]);
    await loadActiveClients(db, []);

    assertEquals("clients" in active && active.clients.map((c) => c.id), [
      "c1",
    ]);
    assertEquals(onboarding, {
      onboardingClients: [
        {
          client_name: "B",
          agency_name: "Ag",
          onboarding_status: "kickoff",
          open_tasks: [tables.tasks[0]],
        },
      ],
    });
    assertEquals(db.log, [
      'clients.select("id, name, tenant_id, agency_id, is_ecommerce, services, pulse_no_results_days, agencies(name)").in("agency_id",["a1","a2"]).eq("status","active").order("name")',
      'clients.select("id, name, agency_id, agencies(name)").in("agency_id",["a1","a2"]).eq("status","onboarding").order("name")',
      'client_onboarding.select("client_id, status, updated_at").in("client_id",["c2"]).order("updated_at",{"ascending":false})',
      'tasks.select("client_id, title, status, due_date, created_at").in("client_id",["c2"]).in("status",["open","in_progress"]).order("due_date",{"ascending":true,"nullsFirst":false}).order("created_at",{"ascending":true})',
      `clients.select("id, name, tenant_id, agency_id, is_ecommerce, services, pulse_no_results_days, agencies(name)").in("agency_id",["${NONE}"]).eq("status","active").order("name")`,
    ]);
    assertEquals(
      await loadOnboardingClients(fakeDb(tables, { failing: { tasks: "t" } }), [
        "a2",
      ]),
      { error: "t" },
    );
  },
);

Deno.test(
  "report tables split active and switched-off tables of the client's services",
  async () => {
    const client = tables.clients[0];
    const result = await loadClientReportTables(fakeDb(tables), [client]);
    if (!("reportTables" in result)) {
      throw new Error("expected tables");
    }

    assertEquals(
      [
        result.reportTables.allTables.length,
        ids(result.reportTables.activeByClient),
        ids(result.reportTables.offByClient),
      ],
      [3, ["r1"], ["r2"]],
    );
    assertEquals(await loadClientReportTables(fakeDb(tables), []), {
      reportTables: {
        allTables: [],
        activeByClient: new Map(),
        offByClient: new Map(),
      },
    });
    assertEquals(
      await loadClientReportTables(
        fakeDb(tables, { failing: { crm_tables: "x" } }),
        [client],
      ),
      { error: "x" },
    );
  },
);

Deno.test(
  "client calls are optional, and critical alerts read the alert tenants",
  async () => {
    const calls = await loadLatestClientCalls(
      fakeDb(
        {},
        { rpc: () => ({ data: [{ client_id: "c1", at: "1" }], error: null }) },
      ),
      ["c1"],
    );
    const missing = await loadLatestClientCalls(
      fakeDb({}, { rpc: () => ({ data: null, error: { message: "no fn" } }) }),
      ["c1"],
    );
    const db = fakeDb(tables);
    const issues = await loadCriticalIssues(
      db,
      ["t1", "t2"],
      [tables.clients[0]],
      new Map([["c1", [tables.crm_tables[0]]]]),
    );

    assertEquals(
      [
        calls.clientCallDataAvailable,
        calls.latestCallByClient.get("c1"),
        missing.clientCallDataAvailable,
      ],
      [true, { client_id: "c1", at: "1" }, false],
    );
    assertEquals(db.log, [
      'campaign_alerts.select("client_id, ad_account_id, campaign_id, campaign_name, alert_type, severity").in("tenant_id",["t1","t2"]).is("resolved_at",null).order("created_at",{"ascending":false}).limit(500)',
    ]);
    assertEquals(Array.isArray(issues), true);
  },
);
