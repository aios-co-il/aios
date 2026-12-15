import { assert, assertEquals, assertFalse } from "jsr:@std/assert@1";
import { clientReportLinks } from "./links.ts";
import { isCampaignReportQuestion } from "./question.ts";
import { clientReportReply } from "./reply.ts";
import { fakeDb } from "./fake-db.test-fixture.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const CLIENT = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

Deno.test("isCampaignReportQuestion", async (t) => {
  await t.step("a plain question about results counts", () => {
    for (const text of [
      "כרמן, מה מצב הקמפיינים השבוע?",
      "כמה לידים היו אתמול?",
      'אפשר את הדו"ח?',
      "כרמן איך התוצאות בפייסבוק",
    ]) {
      assert(isCampaignReportQuestion(text), text);
    }
  });

  await t.step("a request to change something goes to the team", () => {
    for (const text of [
      "כרמן תעלו את התקציב לקמפיין",
      "אפשר לעצור את הקמפיין?",
      "תכבו את המודעה הזאת",
    ]) {
      assertFalse(isCampaignReportQuestion(text), text);
    }
  });

  await t.step("anything else is not a report question", () => {
    assertFalse(isCampaignReportQuestion("כרמן, מתי הפגישה הבאה?"));
    assertFalse(isCampaignReportQuestion("תודה רבה"));
  });
});

Deno.test("clientReportLinks", async (t) => {
  const schedule = (over: Record<string, unknown>) => ({
    tenant_id: TENANT,
    client_id: CLIENT,
    enabled: true,
    target_type: "table",
    table_id: "t1",
    dashboard_id: null,
    ...over,
  });
  const share = (over: Record<string, unknown>) => ({
    tenant_id: TENANT,
    table_id: "t1",
    share_token: "tok-1",
    is_active: true,
    ...over,
  });

  await t.step(
    "only active shares of enabled schedules, in the tenant",
    async () => {
      const links = await clientReportLinks(
        fakeDb({
          report_schedules: [
            schedule({}),
            schedule({ table_id: "t2" }),
            schedule({ table_id: "t3", enabled: false }),
            schedule({
              target_type: "dashboard",
              table_id: null,
              dashboard_id: "d1",
            }),
          ],
          table_shares: [
            share({}),
            share({ table_id: "t2", share_token: "off", is_active: false }),
            share({ table_id: "t3", share_token: "disabled-schedule" }),
            share({ table_id: "t1", share_token: "foreign", tenant_id: OTHER }),
          ],
          dashboard_shares: [
            {
              tenant_id: TENANT,
              dashboard_id: "d1",
              share_token: "dash",
              is_active: true,
            },
          ],
        }),
        TENANT,
        [CLIENT],
      );
      assertEquals(links, [
        "https://aios.co.il/shared/table/tok-1",
        "https://aios.co.il/shared/dashboard/dash",
      ]);
    },
  );

  await t.step("no schedule, no link (nothing new is shared)", async () => {
    assertEquals(
      await clientReportLinks(fakeDb({ table_shares: [share({})] }), TENANT, [
        CLIENT,
      ]),
      [],
    );
  });
});

Deno.test("clientReportReply carries every link", () => {
  const text = clientReportReply(["https://a", "https://b"]);
  assert(text.includes("https://a\nhttps://b"));
});
