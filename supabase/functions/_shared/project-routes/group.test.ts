import { assertEquals } from "jsr:@std/assert@1";
import { routeGroupToProject, type GroupMessage } from "./group.ts";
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
  is_default: false,
  engine: "claude",
};

type Tables = {
  routes: Array<unknown>;
  groups: Array<{ id: string; is_blocked: boolean }>;
  /** The fingerprint claim's result: a repeat finds an earlier claim. */
  repeat?: boolean;
  /** The org's group connection has the group. */
  connected?: boolean;
  /** What starting a run answers. */
  fireError?: string;
};

/** A database fake for the group lookup and the repeat claim; records the tables it writes. */
function fakeDb(tables: Tables) {
  const writes: Array<string> = [];
  const fires: Array<Record<string, unknown>> = [];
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
      if (table === "claude_group_chats") {
        const data = tables.connected ? { group_chat_id: GROUP } : null;
        return { data, error: null };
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
      or: () => chain,
      ilike: () => chain,
      limit: () => chain,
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
  /** The only database function a connected group's message calls: starting its run. */
  function rpc(name: string, args: Record<string, unknown>) {
    fires.push({ name, ...args });
    const error = tables.fireError ? { message: tables.fireError } : null;
    return Promise.resolve({ data: null, error });
  }
  return { db: { from: builder, rpc } as unknown as DbClient, writes, fires };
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

  await t.step(
    "sends a connected group to its own run, even when a project lists it",
    async () => {
      const { db, writes, fires } = fakeDb({
        routes: [ROUTE],
        groups: [{ id: "g", is_blocked: false }],
        connected: true,
      });
      assertEquals(await routeGroupToProject(db, MESSAGE), true);
      assertEquals(fires.length, 1);
      assertEquals(fires[0].name, "claude_group_fire");
      assertEquals(
        fires[0].p_message,
        "Felix (972521234567): תבנה לי אוטומציה",
      );
      const target = fires[0].p_reply_whatsapp as Record<string, unknown>;
      assertEquals(target.chat_id, GROUP);
      assertEquals(target.tenant_id, "tenant");
      // No project session got the message.
      assertEquals(writes.includes("claude_session_messages"), false);
      assertEquals(writes.includes("carmen_project_requests"), false);
    },
  );

  await t.step(
    "keeps a connected group from Carmen when its run fails",
    async () => {
      const { db } = fakeDb({
        routes: [],
        groups: [{ id: "g", is_blocked: false }],
        connected: true,
        fireError: "down",
      });
      assertEquals(await routeGroupToProject(db, MESSAGE), true);
    },
  );

  await t.step("leaves a blocked connected group to Carmen", async () => {
    const { db, fires } = fakeDb({
      routes: [],
      groups: [{ id: "g", is_blocked: true }],
      connected: true,
    });
    assertEquals(await routeGroupToProject(db, MESSAGE), false);
    assertEquals(fires, []);
  });
});
