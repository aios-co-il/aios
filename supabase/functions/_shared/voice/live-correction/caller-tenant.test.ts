import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../../supabase-clients.ts";
import { callerTenant } from "./caller-tenant.ts";

const ORG = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";

/** A client with ORG as the user's active organization and these membership rows. */
function fakeDb(rows: Array<unknown> | null, error: unknown = null): DbClient {
  const query: Record<string, unknown> = {
    limit: () => Promise.resolve({ data: rows, error }),
  };
  query.select = query.eq = () => query;
  return {
    rpc: () => Promise.resolve({ data: ORG, error: null }),
    from: () => query,
  } as unknown as DbClient;
}

Deno.test(
  "callerTenant is the active organization of a member only",
  async () => {
    assertEquals(await callerTenant(fakeDb([{ user_id: USER }]), USER), ORG);
    assertEquals(await callerTenant(fakeDb([]), USER), undefined);
    assertEquals(
      await callerTenant(fakeDb(null, { message: "down" }), USER),
      undefined,
    );
  },
);

Deno.test(
  "callerTenant takes the organization the client names from a member only",
  async () => {
    const named = "33333333-3333-4333-8333-333333333333";
    assertEquals(
      await callerTenant(fakeDb([{ user_id: USER }]), USER, named),
      named,
    );
    // Not a member there: no fall back to another organization's names either.
    assertEquals(await callerTenant(fakeDb([]), USER, named), undefined);
  },
);
