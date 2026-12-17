import { assertEquals } from "jsr:@std/assert@1";
import { authorizeSyncShopifyData } from "./sync-auth.ts";

type StoreRow = { id: string; tenant_id: string };

function fakeAdmin(
  stores: Array<StoreRow>,
  tenantByUser: Record<string, string>,
) {
  return {
    from(table: string) {
      if (table !== "shopify_stores") {
        throw new Error(`unexpected table ${table}`);
      }
      let filter: { id?: string; tenant_id?: string } = {};
      const query = {
        eq(col: string, val: string) {
          filter = { ...filter, [col]: val };
          return query;
        },
        maybeSingle: async () => {
          const row = stores.find(
            (s) =>
              (!filter.id || s.id === filter.id) &&
              (!filter.tenant_id || s.tenant_id === filter.tenant_id),
          );
          return { data: row ? { id: row.id } : null, error: null };
        },
      };
      return {
        select() {
          return query;
        },
      };
    },
    auth: {
      getUser: async () => ({
        data: { user: { id: "user-a" } },
        error: null,
      }),
    },
    rpc: async (fn: string, args: { _user_id: string }) => {
      if (fn !== "get_user_tenant_id") {
        throw new Error(fn);
      }
      return { data: tenantByUser[args._user_id] ?? null, error: null };
    },
  };
}

Deno.test("user JWT rejects store_id from another tenant", async () => {
  const admin = fakeAdmin([{ id: "store-b", tenant_id: "tenant-b" }], {
    "user-a": "tenant-a",
  });
  const result = await authorizeSyncShopifyData(
    new Request("https://example.test", {
      headers: { Authorization: "Bearer user-jwt" },
    }),
    { store_id: "store-b" },
    admin,
  );
  assertEquals(result instanceof Response, true);
  assertEquals((result as Response).status, 403);
});

Deno.test("user JWT allows store in own tenant", async () => {
  const admin = fakeAdmin([{ id: "store-a", tenant_id: "tenant-a" }], {
    "user-a": "tenant-a",
  });
  const result = await authorizeSyncShopifyData(
    new Request("https://example.test", {
      headers: { Authorization: "Bearer user-jwt" },
    }),
    { store_id: "store-a", tenant_id: "tenant-b" },
    admin,
  );
  assertEquals(result, {
    mode: "tenant",
    tenantId: "tenant-a",
    storeId: "store-a",
  });
});
