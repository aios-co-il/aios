import { assertEquals } from "jsr:@std/assert@1";
import { fakeDb } from "../../client-reports/fake-db.test-fixture.ts";
import { answerClientReport } from "./client-report-reply.ts";
import type { RoutedTurn } from "./contracts.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const CLIENT = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const CHAT = "120363111222333@g.us";

const TABLES = {
  report_schedules: [
    {
      tenant_id: TENANT,
      client_id: CLIENT,
      enabled: true,
      target_type: "table",
      table_id: "t1",
      dashboard_id: null,
    },
  ],
  table_shares: [
    { tenant_id: TENANT, table_id: "t1", share_token: "tok", is_active: true },
  ],
};

/** The client's message as a turn; what Carmen sent comes back in `sent`. */
function turn(messageText: string, tables: typeof TABLES | object = TABLES) {
  const sent: Array<{ chatId: string; text: string }> = [];
  const routed = {
    ctx: { tenantId: TENANT, messageText },
    supabase: fakeDb(tables as never),
    chatId: CHAT,
    routedSend: (chatId: string, text: string) => {
      sent.push({ chatId, text });
      return Promise.resolve();
    },
  } as unknown as RoutedTurn;
  return { routed, sent };
}

Deno.test("answerClientReport", async (t) => {
  await t.step("a campaign question gets the report link", async () => {
    const { routed, sent } = turn("כרמן כמה לידים היו השבוע?");
    assertEquals(
      await answerClientReport(routed, { clientIds: [CLIENT] }),
      true,
    );
    assertEquals(sent.length, 1);
    assertEquals(sent[0].chatId, CHAT);
    assertEquals(
      sent[0].text.includes("https://aios.co.il/shared/table/tok"),
      true,
    );
  });

  await t.step("a budget request is left to the team", async () => {
    const { routed, sent } = turn("כרמן תעלו את התקציב של הקמפיין");
    assertEquals(
      await answerClientReport(routed, { clientIds: [CLIENT] }),
      false,
    );
    assertEquals(sent, []);
  });

  await t.step("no shared report: nothing sent, the team gets it", async () => {
    const { routed, sent } = turn("מה מצב הקמפיינים?", {});
    assertEquals(
      await answerClientReport(routed, { clientIds: [CLIENT] }),
      false,
    );
    assertEquals(sent, []);
  });
});
