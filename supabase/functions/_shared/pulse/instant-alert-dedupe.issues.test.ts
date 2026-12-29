import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import {
  fakeSupabase,
  healthy,
  NO_CONTACT_OFF,
  OWNER_RECIPIENT,
  run,
  WEDNESDAY,
} from "./fake-alert-log.ts";
import { decideInstantAlertDelivery } from "./instant-alert-dedupe.ts";
import { connectionLostFingerprint } from "./instant-alert-fingerprint.ts";

/** A client's connection_lost finding made of these issues. */
function lost(...issues: Array<string>) {
  return {
    rule_type: "connection_lost" as const,
    fingerprint: connectionLostFingerprint("c1", issues),
  };
}

Deno.test("decideInstantAlertDelivery on a client's open issues", async (t) => {
  await t.step("the same issues, or fewer, are not sent again", () => {
    const rows = [lost("ad=A", "ad=B")];
    assertStrictEquals(
      decideInstantAlertDelivery(lost("ad=B", "ad=A"), rows).send,
      false,
    );
    assertStrictEquals(
      decideInstantAlertDelivery(lost("ad=A"), rows).send,
      false,
    );
  });

  await t.step("an issue that flaps back is not sent again", () => {
    const rows = [lost("ad=B"), lost("ad=A")];
    assertStrictEquals(
      decideInstantAlertDelivery(lost("ad=A", "ad=B"), rows).send,
      false,
    );
  });

  await t.step("a new issue is sent at once", () => {
    assertStrictEquals(
      decideInstantAlertDelivery(lost("ad=A", "account_disabled="), [
        lost("ad=A"),
      ]).send,
      true,
    );
  });

  await t.step("a row from before the issue keys covers what was open", () => {
    assertStrictEquals(
      decideInstantAlertDelivery(lost("ad=A"), [
        { fingerprint: "connection_lost:c1:open" },
      ]).send,
      false,
    );
  });
});

Deno.test("a disapproved ad that stays open for days", async () => {
  const supabase = fakeSupabase();
  const ad = (campaignName: string) => ({
    clientId: "c1",
    alertType: "ad_disapproved",
    campaignName,
  });
  const sentOnDay: Array<number> = [];
  const days = [[ad("A")], [ad("A")], [ad("A"), ad("B")], [ad("A"), ad("B")]];
  for (const [day, criticalIssues] of days.entries()) {
    const now = new Date(WEDNESDAY.getTime() + day * 25 * 3600e3);
    const { sends } = await run(supabase, now, [healthy()], {
      criticalIssues,
      rules: { ...NO_CONTACT_OFF, instant_wa_critical_only: true },
    });
    sentOnDay.push(sends.length);
  }
  // Told once, and again only when a second campaign's ad is disapproved.
  assertEquals(sentOnDay, [1, 0, 1, 0]);
});

Deno.test("a row from before the issue keys holds one day", async (t) => {
  /** Alerts sent for an account disabled `hours` after such a row went out. */
  async function sendsAfter(hours: number) {
    const sentAt = new Date(WEDNESDAY.getTime() - hours * 3600e3);
    const supabase = fakeSupabase([
      {
        tenant_id: "t1",
        client_id: "c1",
        rule_type: "connection_lost",
        fingerprint: "connection_lost:c1:open",
        recipient_phone: OWNER_RECIPIENT.phone,
        sent_at: sentAt.toISOString(),
      },
    ]);
    const { sends } = await run(supabase, WEDNESDAY, [healthy()], {
      criticalIssues: [{ clientId: "c1", alertType: "account_disabled" }],
      rules: { ...NO_CONTACT_OFF, instant_wa_critical_only: true },
    });
    return sends.length;
  }

  await t.step("the first run repeats nothing", async () => {
    assertStrictEquals(await sendsAfter(3), 0);
  });

  await t.step("a new issue two days after it is sent", async () => {
    assertStrictEquals(await sendsAfter(48), 1);
  });
});
