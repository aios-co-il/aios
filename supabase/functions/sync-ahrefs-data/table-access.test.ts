import { assertEquals } from "jsr:@std/assert@1";
import { maySyncTable } from "./table-access.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";

/** A fake client: tenant_users rows and the is_super_admin answer. */
function fakeDb(members: Array<string>, superAdmin: boolean) {
  return {
    from: () => {
      const filters: Record<string, string> = {};
      const q = {
        select: () => q,
        eq: (k: string, v: string) => {
          filters[k] = v;
          return q;
        },
        limit: () =>
          Promise.resolve({
            data: members.includes(filters.tenant_id)
              ? [{ user_id: filters.user_id }]
              : [],
            error: null,
          }),
      };
      return q;
    },
    rpc: () => Promise.resolve({ data: superAdmin, error: null }),
  } as never;
}

Deno.test("maySyncTable: members and super admins only", async () => {
  assertEquals(await maySyncTable(fakeDb([TENANT], false), TENANT, USER), true);
  assertEquals(await maySyncTable(fakeDb([], true), TENANT, USER), true);
  assertEquals(await maySyncTable(fakeDb([], false), TENANT, USER), false);
  assertEquals(await maySyncTable(fakeDb([TENANT], true), null, USER), false);
});
