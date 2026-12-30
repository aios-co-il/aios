import { assertEquals } from "jsr:@std/assert@1";
import { fakeSupabase } from "../../_shared/testing/fake-supabase.ts";
import { loadAccountWatchers } from "./account-watchers.ts";

const SCOPES = [
  { tenant_id: "t1", agency_id: "a1", recipient_user_id: "u1", enabled: true },
  { tenant_id: "t1", agency_id: "a2", recipient_user_id: "u2", enabled: false },
  { tenant_id: "t2", agency_id: "a1", recipient_user_id: "u3", enabled: true },
];
const CLIENTS = [
  { id: "c1", tenant_id: "t1", agency_id: "a1" },
  { id: "c2", tenant_id: "t1", agency_id: "a2" },
];

Deno.test("loadAccountWatchers", async (t) => {
  await t.step(
    "a client's watchers are those of an enabled scope on its own org and agency",
    async () => {
      assertEquals(
        await loadAccountWatchers(
          fakeSupabase({ ad_account_watch_scopes: SCOPES }),
          CLIENTS,
        ),
        new Map([
          ["c1", ["u1"]],
          ["c2", []],
        ]),
      );
    },
  );

  await t.step("a failed read leaves no one out", async () => {
    assertEquals(
      await loadAccountWatchers(
        fakeSupabase(
          { ad_account_watch_scopes: SCOPES },
          { failing: { ad_account_watch_scopes: "boom" } },
        ),
        CLIENTS,
      ),
      new Map(),
    );
  });
});
