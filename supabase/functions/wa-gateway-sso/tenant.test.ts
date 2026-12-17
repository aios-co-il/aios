import { assertEquals } from "jsr:@std/assert@1";
import { readRequestedTenantId, resolveSsoTenantId } from "./tenant.ts";

const USER = "00000000-0000-4000-8000-000000000001";
const TENANT_A = "00000000-0000-4000-8000-0000000000aa";
const TENANT_B = "00000000-0000-4000-8000-0000000000bb";

type Row = { user_id: string; tenant_id: string };

function membershipDb(
  memberships: Array<Row>,
  fallbackTenantId: string | null,
) {
  return {
    from(_table: string) {
      let userId = "";
      let tenantId: string | undefined;
      const chain = {
        select() {
          return chain;
        },
        eq(column: string, value: string) {
          if (column === "user_id") {
            userId = value;
          }
          if (column === "tenant_id") {
            tenantId = value;
          }
          return chain;
        },
        async maybeSingle() {
          const hit = memberships.find(
            (row) =>
              row.user_id === userId &&
              (tenantId === undefined || row.tenant_id === tenantId),
          );
          return {
            data: hit ? { tenant_id: hit.tenant_id } : null,
            error: null,
          };
        },
      };
      return chain;
    },
    rpc(name: string, _args: { _user_id: string }) {
      if (name !== "get_user_tenant_id") {
        throw new Error(`unexpected rpc ${name}`);
      }
      return Promise.resolve({ data: fallbackTenantId, error: null });
    },
  };
}

Deno.test(
  "resolveSsoTenantId returns requested tenant when the user is a member",
  async () => {
    const tenantId = await resolveSsoTenantId(
      membershipDb([{ user_id: USER, tenant_id: TENANT_B }], null) as never,
      USER,
      TENANT_B,
    );
    assertEquals(tenantId, TENANT_B);
  },
);

Deno.test(
  "resolveSsoTenantId falls back when requested tenant is not a membership",
  async () => {
    const tenantId = await resolveSsoTenantId(
      membershipDb([{ user_id: USER, tenant_id: TENANT_A }], TENANT_A) as never,
      USER,
      TENANT_B,
    );
    assertEquals(tenantId, TENANT_A);
  },
);

Deno.test("readRequestedTenantId reads tenant_id from JSON body", async () => {
  const req = new Request("https://x", {
    method: "POST",
    body: JSON.stringify({ tenant_id: TENANT_A }),
  });
  assertEquals(await readRequestedTenantId(req), TENANT_A);
});
