// Production answered 400 for every client of an organization such as DMM:
// the "no level below a sub-organization" check tested the new org's type
// instead of the source's. Copied contacts also lacked client_contacts'
// required tenant_id.
import { assertEquals } from "jsr:@std/assert@1";
import {
  external,
  recordNetwork,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { stdServedHandler } from "./std-served-handler.test-fixture.ts";

Deno.env.set("SUPABASE_URL", "http://supabase.test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
const handler = await stdServedHandler(() => import("./index.ts"));

function routes(sourceTenant: unknown, role: string): Array<Route> {
  return [
    external("/auth/v1/user", { id: "U1", aud: "authenticated" }),
    rest("GET", "user_roles", [{ role, tenant_id: "SRC" }]),
    rest("GET", "clients", [{ id: "C1", name: "Acme", tenant_id: "SRC" }]),
    rest("GET", "tenants", (call: { url: string }) =>
      call.url.includes("slug=") ? [] : sourceTenant,
    ),
    rest("GET", "client_contacts", [{ contact_name: "Dana", email: null }]),
    rest("POST", "tenants", [{ id: "NEW", name: "Acme" }]),
    rest("POST", "agencies", [{ id: "AG-NEW" }]),
    rest("POST", "clients", [{ id: "C-NEW" }]),
  ];
}

async function createOrg(sourceTenant: unknown, role = "owner") {
  const network = recordNetwork(routes(sourceTenant, role));
  try {
    const response = await handler(
      new Request("http://edge.test/create-org-for-client", {
        method: "POST",
        headers: { authorization: "Bearer user-jwt" },
        body: JSON.stringify({ client_id: "C1", clone_carmen: false }),
      }),
    );
    await response.text();
    function inserted(table: string): unknown {
      return network.calls.find(
        ({ method, url }) =>
          method === "POST" && new URL(url).pathname === `/rest/v1/${table}`,
      )?.body;
    }
    return {
      status: response.status,
      tenant: inserted("tenants") as Record<string, unknown> | undefined,
      contacts: inserted("client_contacts") as
        Array<Record<string, unknown>> | undefined,
    };
  } finally {
    network.restore();
  }
}

const options = { sanitizeOps: false, sanitizeResources: false };

for (const [source, child] of [
  ["root", "organization"],
  ["organization", "sub_organization"],
]) {
  Deno.test({
    name: `a client of the ${source} gets one ${child} under it`,
    ...options,
    fn: async () => {
      const { status, tenant, contacts } = await createOrg([
        { org_type: source },
      ]);
      assertEquals(status, 200);
      assertEquals(tenant?.org_type, child);
      assertEquals(tenant?.parent_tenant_id, "SRC");
      assertEquals(contacts?.[0].tenant_id, "NEW");
    },
  });
}

for (const role of ["owner", "super_admin"]) {
  Deno.test({
    name: `a sub-organization cannot get a level below it (${role})`,
    ...options,
    fn: async () => {
      const { status, tenant } = await createOrg(
        [{ org_type: "sub_organization" }],
        role,
      );
      assertEquals(status, 400);
      assertEquals(tenant, undefined);
    },
  });
}

Deno.test({
  name: "an unreadable source organization creates nothing",
  ...options,
  fn: async () => {
    const { status, tenant } = await createOrg(
      new Status(500, { message: "timeout" }),
    );
    assertEquals(status, 500);
    assertEquals(tenant, undefined);
  },
});
