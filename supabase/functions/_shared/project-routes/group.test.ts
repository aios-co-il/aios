import { assertEquals } from "jsr:@std/assert@1";
import {
  groupReplyTarget,
  routeGroupToProject,
  type GroupMessage,
} from "./group.ts";
import type { DbClient } from "../supabase-clients.ts";

const GROUP = "120363000000000001@g.us";

/** A group message from Felix. */
const MESSAGE: GroupMessage = {
  tenantId: "tenant",
  integrationId: "11111111-1111-4111-8111-111111111111",
  connectionUserId: "line-owner",
  groupChatId: GROUP,
  authorPhone: "972521234567",
  senderName: "Felix",
  messageText: "תבנה לי אוטומציה",
};

/** The route that lists the group. */
const ROUTE = {
  id: "route",
  tenant_id: "tenant",
  owner_user_id: "owner",
  trigger_word: "אוטומטור",
  aliases: [],
  label: "אוטומטור",
  description: null,
  cloud_session_id: "session_abc",
  allowed_phones: [],
  emoji: null,
};

type Tables = {
  routes: Array<unknown>;
  groups: Array<{ id: string; is_blocked: boolean }>;
  /** The fingerprint claim's result: a repeat finds an earlier claim. */
  repeat?: boolean;
};

/** A database fake for the group lookup and the repeat claim; records the tables it writes. */
function fakeDb(tables: Tables) {
  const writes: Array<string> = [];
  /** One query chain on a table. */
  function builder(table: string) {
    /** What the chain resolves to. */
    function result() {
      if (table === "carmen_project_routes") {
        return { data: tables.routes, error: null };
      }
      if (table === "whatsapp_groups") {
        return { data: tables.groups, error: null };
      }
      if (table === "processed_webhook_messages") {
        return {
          data: tables.repeat ? { external_message_id: "x" } : null,
          error: null,
        };
      }
      return { data: null, error: null };
    }
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      contains: () => chain,
      order: () => chain,
      insert: () => {
        writes.push(table);
        return chain;
      },
      maybeSingle: () => Promise.resolve(result()),
      single: () => Promise.resolve(result()),
      then: (resolve: (value: unknown) => unknown) => resolve(result()),
    };
    return chain;
  }
  return { db: { from: builder } as unknown as DbClient, writes };
}

Deno.test("routeGroupToProject", async (t) => {
  await t.step("leaves a group no route lists to Carmen", async () => {
    const { db, writes } = fakeDb({
      routes: [],
      groups: [{ id: "g", is_blocked: false }],
    });
    assertEquals(await routeGroupToProject(db, MESSAGE), false);
    assertEquals(writes, []);
  });

  await t.step("leaves a blocked group to Carmen", async () => {
    const { db, writes } = fakeDb({
      routes: [ROUTE],
      groups: [{ id: "g", is_blocked: true }],
    });
    assertEquals(await routeGroupToProject(db, MESSAGE), false);
    assertEquals(writes, []);
  });

  await t.step("ignores an empty message", async () => {
    const { db } = fakeDb({
      routes: [ROUTE],
      groups: [{ id: "g", is_blocked: false }],
    });
    assertEquals(
      await routeGroupToProject(db, { ...MESSAGE, messageText: "  " }),
      false,
    );
  });

  await t.step("drops a repeat delivery without sending it", async () => {
    const { db, writes } = fakeDb({
      routes: [ROUTE],
      groups: [{ id: "g", is_blocked: false }],
      repeat: true,
    });
    assertEquals(await routeGroupToProject(db, MESSAGE), true);
    assertEquals(writes, []);
  });
});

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
