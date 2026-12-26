import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { activeTenant } from "./dictate.ts";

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
  "activeTenant is the active organization of a member only",
  async () => {
    assertEquals(await activeTenant(fakeDb([{ user_id: USER }]), USER), ORG);
    assertEquals(await activeTenant(fakeDb([]), USER), undefined);
    assertEquals(
      await activeTenant(fakeDb(null, { message: "down" }), USER),
      undefined,
    );
  },
);
