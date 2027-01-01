import { assertEquals } from "jsr:@std/assert@1";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import { tenantGuardedClient, type TenantGuardScope } from "./tenant-guard.ts";

const SCOPE: TenantGuardScope = {
  tenantId: "t1",
  sharedAgencies: [{ sourceTenantId: "t2", agencyId: "a2" }],
  sharedClients: [{ sourceTenantId: "t2", clientId: "c9" }],
  clients: { clientIds: ["c1", "c2"] },
  memory: { audiences: ["everyone"], clientIds: ["c1"], ownerUserId: "u1" },
};
const OWN = "(audience.in.(everyone),client_id.in.(c1),owner_user_id.eq.u1)";

Deno.test("a tool reads only the memories its caller may be told", async () => {
  for (const memoryOnly of [false, true]) {
    const query = await readPointers({ ...SCOPE, memoryOnly });
    assertEquals(query.get("tenant_id"), "eq.t1");
    assertEquals(query.getAll("or"), [OWN]);
  }
});

Deno.test("a tool whose caller's memories are unknown reads none", async () => {
  const query = await readPointers({ ...SCOPE, memory: undefined });
  assertEquals(query.getAll("or"), ["(audience.in.(none))"]);
});

Deno.test("the kill switch opens other tables, not the memory", async () => {
  const fixture = executorClient([[]]);
  await tenantGuardedClient(fixture.context.supabase, {
    ...SCOPE,
    memoryOnly: true,
  })
    .from("clients")
    .select("id");
  assertEquals(new URL(fixture.calls[0].url).searchParams.has("or"), false);
});

async function readPointers(scope: TenantGuardScope) {
  const fixture = executorClient([[]]);
  await tenantGuardedClient(fixture.context.supabase, scope)
    .from("carmen_memory_pointers")
    .select("id");
  return new URL(fixture.calls[0].url).searchParams;
}
