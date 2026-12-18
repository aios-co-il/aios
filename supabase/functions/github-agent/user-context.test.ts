import { assertEquals } from "jsr:@std/assert@1";
import { getUserContext } from "./user-context.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";

Deno.test("getUserContext reads profiles.full_name", async () => {
  let profileSelect = "";
  const client = {
    from(table: string) {
      const chain = {
        select(cols: string) {
          if (table === "profiles") {
            profileSelect = cols;
          }
          return chain;
        },
        eq: () => chain,
        single: () =>
          Promise.resolve({
            data: { full_name: "David", email: "d@example.com" },
            error: null,
          }),
        limit: () =>
          Promise.resolve({ data: [{ user_id: USER }], error: null }),
        then(resolve: (v: { data: unknown; error: null }) => void) {
          if (table === "user_roles") {
            resolve({ data: [{ role: "owner" }], error: null });
          } else if (table === "user_permissions") {
            resolve({ data: [], error: null });
          }
        },
      };
      return chain;
    },
  };

  const ctx = await getUserContext(client, USER, TENANT);
  assertEquals(profileSelect.includes("full_name"), true);
  assertEquals(ctx.display_name, "David");
});
