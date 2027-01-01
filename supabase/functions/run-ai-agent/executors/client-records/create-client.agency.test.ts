import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { clientRecordRoute } from "../../tool-execution/client-record-route.ts";
import { tenantGuardedClient } from "../../tool-execution/tenant-guard.ts";
import {
  executorClient,
  MANAGER_SCOPE,
} from "../executor-client.test-fixture.ts";

const ROW = { id: "client-1", name: "New", status: "active" };

type Agencies = { owned?: Array<string>; shared?: Array<string> };

/** Answers the agency lookups from `agencies`, and the insert with the new row. */
function respond(request: Request, { owned = [], shared = [] }: Agencies) {
  const { pathname, searchParams } = new URL(request.url);
  if (pathname.endsWith("/agencies")) {
    return owned
      .filter((id) => searchParams.get("id") === `eq.${id}`)
      .map((id) => ({ id }));
  }
  if (pathname.endsWith("/agency_tenant_access")) {
    return shared
      .filter((id) => searchParams.get("agency_id") === `eq.${id}`)
      .map((id) => ({ agency_id: id }));
  }
  return pathname.endsWith("/rpc/find_similar_clients") ? [] : ROW;
}

/** Runs create_client for tenant t1 behind the tenant guard, as production does. */
async function create(agencyId: string, agencies: Agencies) {
  const { calls, context } = executorClient(
    (request) => respond(request, agencies),
    200,
    { ...MANAGER_SCOPE, name: "create_client" },
  );
  const supabase = tenantGuardedClient(context.supabase, {
    tenantId: "t1",
    sharedAgencies: [],
    sharedClients: [],
  });
  let refusal: string | null = null;
  try {
    await clientRecordRoute(
      { name: "New", agency_id: agencyId },
      { ...context, supabase },
    );
  } catch (error) {
    refusal = error instanceof Error ? error.message : String(error);
  }
  return {
    refusal,
    lookups: calls.filter((call) => call.method === "GET").map(lookupOf),
    opened: calls
      .filter((call) => call.method === "POST" && !call.url.includes("/rpc/"))
      .map((call) => (call.body as { agency_id: string }).agency_id),
  };
}

/** The table a read went to and the tenant it was narrowed to. */
function lookupOf({ url }: { url: string }) {
  const { pathname, searchParams } = new URL(url);
  return {
    table: pathname.split("/").at(-1),
    tenant:
      searchParams.get("tenant_id") ?? searchParams.get("accessing_tenant_id"),
  };
}

describe("create_client with a requested agency", () => {
  it("opens under an agency of the organization", async () => {
    const result = await create("own", { owned: ["own"] });

    assertEquals(result.refusal, null);
    assertEquals(result.opened, ["own"]);
    assertEquals(result.lookups.at(-1), { table: "agencies", tenant: "eq.t1" });
  });

  it("opens under an agency shared with the organization", async () => {
    const result = await create("shared", { shared: ["shared"] });

    assertEquals(result.refusal, null);
    assertEquals(result.opened, ["shared"]);
    assertEquals(result.lookups.at(-1), {
      table: "agency_tenant_access",
      tenant: "eq.t1",
    });
  });

  it("creates nothing under any other agency", async () => {
    const result = await create("elsewhere", {
      owned: ["own"],
      shared: ["shared"],
    });

    assertEquals(result.refusal, "Agency does not belong to this organization");
    assertEquals(result.opened, []);
  });
});
