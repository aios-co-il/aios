import { assertEquals } from "jsr:@std/assert@1";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

import { fakeSupabase } from "../_shared/testing/fake-supabase.ts";
import { resolveCalendarUser } from "./calendar-user.ts";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

function db(roles: Array<Record<string, unknown>>): SupabaseClient {
  return fakeSupabase({
    profiles: [{ id: "user-p", campaigner_id: "camp-1" }],
    user_roles: roles,
  }) as unknown as SupabaseClient;
}

Deno.test("the campaigner's own user comes first", async () => {
  const sb = db([{ user_id: "owner-a", role: "owner", tenant_id: TENANT_A }]);

  assertEquals(await resolveCalendarUser(sb, "camp-1", TENANT_B), "user-p");
});

Deno.test(
  "without a campaigner user the task's own tenant owner is used",
  async () => {
    const sb = db([
      { user_id: "owner-a", role: "owner", tenant_id: TENANT_A },
      { user_id: "owner-b", role: "owner", tenant_id: TENANT_B },
    ]);

    assertEquals(await resolveCalendarUser(sb, null, TENANT_B), "owner-b");
  },
);

Deno.test("another tenant's owner is never used", async () => {
  const sb = db([{ user_id: "owner-a", role: "owner", tenant_id: TENANT_A }]);

  assertEquals(await resolveCalendarUser(sb, "camp-x", TENANT_B), null);
});
