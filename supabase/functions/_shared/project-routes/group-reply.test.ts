import { assertEquals } from "jsr:@std/assert@1";
import { groupReplyTarget } from "./group-reply.ts";
import type { GroupMessage } from "./group.ts";
import type { DbClient } from "../supabase-clients.ts";

const GROUP = "120363000000000001@g.us";

/** A group message from Felix on the line 1111…. */
const MESSAGE: GroupMessage = {
  tenantId: "tenant",
  integrationId: "11111111-1111-4111-8111-111111111111",
  connectionUserId: "line-owner",
  groupChatId: GROUP,
  authorPhone: "972521234567",
  senderName: "Felix",
  messageText: "תבנה לי אוטומציה",
};

/** The tenant's Carmen trigger steps and active automations, for the reply's automation. */
function automationDb(
  steps: Array<{ automation_id: string; configuration: unknown }>,
) {
  /** One query chain on a table. */
  function builder(table: string) {
    const result =
      table === "automation_flow_steps"
        ? { data: steps, error: null }
        : table === "automations"
          ? {
              data: steps.map((step) => ({
                id: step.automation_id,
                name: "Carmen",
                configuration: {},
              })),
              error: null,
            }
          : { data: null, error: null };
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      in: () => chain,
      then: (resolve: (value: unknown) => unknown) => resolve(result),
    };
    return chain;
  }
  return { from: builder } as unknown as DbClient;
}

Deno.test("groupReplyTarget", async (t) => {
  await t.step(
    "answers through the automation pinned to the line the message came on",
    async () => {
      const db = automationDb([
        {
          automation_id: "carmen-on-line",
          configuration: {
            carmen_integration_id: MESSAGE.integrationId,
            carmen_scope_mode: "specific_phone",
            carmen_allowed_phones: ["972500000000"],
          },
        },
      ]);
      const target = await groupReplyTarget(db, MESSAGE, MESSAGE.authorPhone);
      assertEquals(target.automation_id, "carmen-on-line");
      assertEquals(target.chat_id, GROUP);
      assertEquals(target.is_group, true);
    },
  );

  await t.step(
    "leaves the automation unset when none serves the line",
    async () => {
      const db = automationDb([
        {
          automation_id: "carmen-other-line",
          configuration: {
            carmen_integration_id: "22222222-2222-4222-8222-222222222222",
          },
        },
      ]);
      const target = await groupReplyTarget(db, MESSAGE, MESSAGE.authorPhone);
      assertEquals(target.automation_id, null);
    },
  );
});
