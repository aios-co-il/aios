import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { adsDisconnect } from "./disconnect-fixtures.ts";
import {
  fakeSupabase,
  healthy,
  NO_CONTACT_OFF,
  run,
  WEDNESDAY,
} from "./fake-alert-log.ts";

const WATCHER = {
  user_id: "u-watcher",
  name: "Watcher",
  phone: "972500000011",
  source: "configured" as const,
};
const OTHER = {
  user_id: "u-other",
  name: "Other",
  phone: "972500000012",
  source: "configured" as const,
};

/** One critical-only run on client c1, whose ad accounts u-watcher watches. */
async function sendsFor(
  alertTypes: Array<string>,
  watcherIds: Array<string> = [WATCHER.user_id],
  supabase = fakeSupabase(),
) {
  const { sends } = await run(
    supabase,
    WEDNESDAY,
    [{ ...healthy(), account_watcher_ids: watcherIds }],
    {
      reportRecipients: [WATCHER, OTHER],
      criticalIssues: alertTypes.map((alertType) => ({
        clientId: "c1",
        alertType,
        label: alertType,
      })),
      rules: { ...NO_CONTACT_OFF, instant_wa_critical_only: true },
    },
  );
  return new Map(sends.map((send) => [send.phone, send.message]));
}

Deno.test("a stopped account that ad-account-watch reports", async (t) => {
  for (const type of ["account_disabled", "ad_account_billing_issue"]) {
    await t.step(`${type}: only the watcher is left out`, async () => {
      assertEquals([...(await sendsFor([type])).keys()], [OTHER.phone]);
    });
  }

  await t.step("without a watch everyone gets it", async () => {
    assertEquals(
      [...(await sendsFor(["account_disabled"], [])).keys()],
      [WATCHER.phone, OTHER.phone],
    );
  });

  await t.step("the watcher still gets the client's other issue", async () => {
    const supabase = fakeSupabase();
    const types = ["ad_account_billing_issue", "ad_disapproved"];
    const sends = await sendsFor(types, [WATCHER.user_id], supabase);
    const watcher = sends.get(WATCHER.phone) ?? "";
    const other = sends.get(OTHER.phone) ?? "";
    assertStrictEquals(watcher.includes("מודעה לא מאושרת"), true);
    assertStrictEquals(watcher.includes("ad_account_billing_issue"), false);
    assertStrictEquals(other.includes("מודעה לא מאושרת"), true);
    assertStrictEquals(other.includes("ad_account_billing_issue"), true);

    const again = await sendsFor(types, [WATCHER.user_id], supabase);
    assertStrictEquals(again.size, 0);
  });

  await t.step("a lost Meta connection still reaches the watcher", async () => {
    const { sends } = await run(fakeSupabase(), WEDNESDAY, [], {
      reportRecipients: [WATCHER],
      disconnects: [adsDisconnect({ integration_type: "facebook" })],
      rules: { ...NO_CONTACT_OFF, instant_wa_critical_only: true },
    });
    assertEquals(
      sends.map((send) => send.phone),
      [WATCHER.phone],
    );
  });
});
