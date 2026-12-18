// The share and clone half of the create-org-for-client test database, for
// handler-routes.test-fixture.ts; draws continue the scenario's stream.
import {
  type Call,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export function failsWith(
  rnd: () => number,
  p: number,
  message: string,
): Status | undefined {
  return rnd() < p ? new Status(400, { message }) : undefined;
}

export function shareRoutes(rnd: () => number): Array<Route> {
  const fails = failsWith;
  return [
    rest("GET", "tenant_integrations", (call: Call) =>
      call.url.includes("integration_type=eq.llm")
        ? rnd() < 0.6
          ? [{ id: "LLM1" }]
          : []
        : rnd() < 0.15
          ? new Status(400, { message: "integ load" })
          : [
              { id: "I1", integration_type: "llm" },
              { id: "I2", integration_type: "facebook" },
            ],
    ),
    rest(
      "POST",
      "integration_tenant_access",
      () => fails(rnd, 0.2, "access") ?? [],
    ),
    rest(
      "GET",
      "social_pages",
      fails(rnd, 0.15, "pages load") ?? [{ id: "P1" }, { id: "P2" }],
    ),
    rest(
      "POST",
      "social_pages_shared_tenants",
      fails(rnd, 0.2, "pages share") ?? [],
    ),
    rest(
      "GET",
      "social_media_wordpress_sites",
      rnd() < 0.5 ? [{ id: "W1" }] : [],
    ),
    rest(
      "POST",
      "wordpress_sites_shared_tenants",
      fails(rnd, 0.2, "sites share") ?? [],
    ),
    rest(
      "GET",
      "crm_tables",
      fails(rnd, 0.15, "tables load") ?? [{ id: "T1" }],
    ),
    rest(
      "POST",
      "crm_tables_shared_tenants",
      fails(rnd, 0.2, "tables share") ?? [],
    ),
    rest(
      "GET",
      "ai_agents",
      rnd() < 0.6
        ? [{ id: "AGENT1", name: "Carmen", is_carmen: true, is_active: true }]
        : [],
    ),
    rest(
      "GET",
      "automations",
      fails(rnd, 0.15, "automations load") ?? [{ id: "A1" }],
    ),
    (call: Call) =>
      call.url.includes("/functions/v1/clone-entity-to-tenant")
        ? rnd() < 0.2
          ? new Response("not json", { status: 500 })
          : { success: true, cloned: 1 }
        : undefined,
  ];
}
