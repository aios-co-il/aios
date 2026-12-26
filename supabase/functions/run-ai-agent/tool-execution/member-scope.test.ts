import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import { loadMemberScope, type ScopedMember } from "./member-scope.ts";
import { clientFilter, NO_CLIENT } from "./tenant-guard.ts";

const CAMPAIGNER = "55555555-5555-4555-8555-555555555555";
const SELLER = "66666666-6666-4666-8666-666666666666";
const MEMBER = {
  userId: "22222222-2222-4222-8222-222222222222",
  roles: [],
  campaignerId: null,
  managedAgencyIds: [],
};

/** Each table's answer; `clients` answers by the filter that asked. */
const rows: Record<string, (url: URL) => unknown> = {
  profiles: () => ({ sales_person_id: SELLER }),
  campaigners: () => null,
  client_team: () => [{ client_id: "assigned" }],
  sales_person_agencies: () => [{ agency_id: "sold-agency" }],
  lead_sales_people: () => [{ lead_id: "shared-lead" }],
  agency_tenant_access: () => [
    { source_tenant_id: "partner", agency_id: "shared-agency" },
  ],
  clients: (url) => {
    const agencies = url.searchParams.get("agency_id") ?? "";
    if (agencies.includes("shared-agency")) {
      return [
        {
          id: "partner-client",
          tenant_id: "partner",
          agency_id: "shared-agency",
        },
      ];
    }
    if (agencies.includes("managed-agency")) {
      return [{ id: "managed" }];
    }
    if (agencies.includes("sold-agency")) {
      return [{ id: "sold" }];
    }
    return [{ id: "seo-client" }];
  },
};

/** The scope of a member with these roles; every case has its own tenant, as shares are cached. */
async function scopeOf(member: Partial<ScopedMember>, failing?: string) {
  const { context, calls } = executorClient(
    [],
    200,
    {},
    undefined,
    (url: URL) => {
      const table = url.pathname.split("/").at(-1) ?? "";
      if (table === failing) {
        return new Response('{"message":"down"}', { status: 500 });
      }
      return rows[table](url);
    },
  );
  const scope = await loadMemberScope(context.supabase, {
    ...MEMBER,
    tenantId: crypto.randomUUID(),
    ...member,
  });
  return { scope, calls };
}

describe("loadMemberScope", () => {
  it("gives a campaigner their assigned clients and own tasks, and no lead", async () => {
    const { scope } = await scopeOf({
      roles: ["campaigner"],
      campaignerId: CAMPAIGNER,
    });

    assertEquals(scope.clientIds, ["assigned"]);
    assertEquals(clientFilter("leads", scope), `id.in.(${NO_CLIENT})`);
    assertEquals(
      clientFilter("tasks", scope),
      `campaigner_id.eq.${CAMPAIGNER}`,
    );
    assertEquals(
      clientFilter("client_updates", scope),
      "client_id.in.(assigned)",
    );
  });

  it("gives a salesperson their own and shared leads and their agencies' clients", async () => {
    const { scope } = await scopeOf({ roles: ["sales_person"] });

    assertEquals(scope.clientIds, ["sold", "partner-client"]);
    assertEquals(
      clientFilter("leads", scope),
      `sales_person_id.eq.${SELLER},id.in.(shared-lead)`,
    );
  });

  it("gives a team manager the clients, leads and tasks of their agencies", async () => {
    const { scope } = await scopeOf({
      roles: ["team_manager"],
      managedAgencyIds: ["managed-agency"],
    });

    assertEquals(scope.clientIds, ["managed", "partner-client"]);
    assertEquals(clientFilter("leads", scope), "agency_id.in.(managed-agency)");
    assertEquals(clientFilter("tasks", scope), "agency_id.in.(managed-agency)");
  });

  it("gives an SEO member the tenant's SEO clients only", async () => {
    const { scope, calls } = await scopeOf({ roles: ["seo"] });

    assertEquals(scope.clientIds, ["seo-client"]);
    assertEquals(clientFilter("leads", scope), `id.in.(${NO_CLIENT})`);
    const read = calls.find((call) => call.url.includes("is_seo_client"));
    assertEquals(
      new URL(read?.url ?? "").searchParams.get("tenant_id")?.startsWith("eq."),
      true,
    );
  });

  it("adds up the roles of a member who holds two", async () => {
    const { scope } = await scopeOf({
      roles: ["campaigner", "seo"],
      campaignerId: CAMPAIGNER,
    });

    assertEquals(scope.clientIds, ["assigned", "seo-client"]);
  });

  it("gives a member with no role no client, lead or task", async () => {
    const { scope } = await scopeOf({ campaignerId: CAMPAIGNER });

    assertEquals(scope.clientIds, []);
    for (const table of ["clients", "leads", "tasks"]) {
      assertEquals(clientFilter(table, scope), `id.in.(${NO_CLIENT})`);
    }
  });

  it("throws when a read fails instead of widening", async () => {
    await assertRejects(
      () =>
        scopeOf(
          { roles: ["campaigner"], campaignerId: CAMPAIGNER },
          "client_team",
        ),
      Error,
      "member scope: client_team",
    );
  });
});
