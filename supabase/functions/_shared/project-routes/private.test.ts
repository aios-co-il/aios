import { assert, assertEquals } from "jsr:@std/assert@1";
import { routePrivateToProject, type PrivateMessage } from "./private.ts";
import type { DbClient } from "../supabase-clients.ts";

const CTO = {
  id: "route-cto",
  tenant_id: "tenant",
  owner_user_id: "david",
  trigger_word: "CTO",
  aliases: [],
  label: "CTO",
  description: null,
  cloud_session_id: "session_abc",
  allowed_phones: ["0521234567"],
};

/** A message from David's phone. */
function message(text: string, senderPhone = "972521234567"): PrivateMessage {
  return {
    tenantId: "tenant",
    integrationId: "line",
    connectionUserId: "line-owner",
    senderPhone,
    messageText: text,
    linePhone: "972501112222",
    outgoing: false,
  };
}

/** A database fake: the routes, an empty conversation list, and writes that succeed. */
function fakeDb(routes: Array<unknown>) {
  const writes: Array<string> = [];
  /** One query chain on a table. */
  function builder(table: string) {
    let writing = false;
    /** What the chain resolves to. */
    function result() {
      if (writing) {
        return { data: { id: `${table}-1`, messages: [] }, error: null };
      }
      if (table === "carmen_project_routes") {
        return { data: routes, error: null };
      }
      return { data: null, error: null };
    }
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      order: () => chain,
      limit: () => chain,
      insert: () => {
        writing = true;
        writes.push(table);
        return chain;
      },
      update: () => {
        writing = true;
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

Deno.test("routePrivateToProject", async (t) => {
  await t.step(
    "hands a listed phone's project word to the project",
    async () => {
      const { db, writes } = fakeDb([CTO]);
      const routed = await routePrivateToProject(
        db,
        message("מיני מי CTO תבדוק את ה-CI"),
      );
      assert(routed.handled);
      assertEquals(routed.provider, "project");
      assert(routed.ack.includes("CTO"));
      assert(writes.includes("ai_conversations"));
    },
  );

  await t.step("leaves a phone the route does not list to Carmen", async () => {
    const { db, writes } = fakeDb([CTO]);
    const routed = await routePrivateToProject(
      db,
      message("CTO תבדוק", "972509999999"),
    );
    assertEquals(routed, { handled: false });
    assertEquals(writes, []);
  });

  await t.step(
    "leaves a message without a project word to Carmen",
    async () => {
      const { db } = fakeDb([CTO]);
      assertEquals(await routePrivateToProject(db, message("כרמן מה שלומך?")), {
        handled: false,
      });
    },
  );

  await t.step(
    "takes the line's own listed phone writing to itself",
    async () => {
      const { db } = fakeDb([CTO]);
      const routed = await routePrivateToProject(db, {
        ...message("CTO תבדוק"),
        linePhone: "972521234567",
        outgoing: true,
      });
      assert(routed.handled);
    },
  );

  await t.step(
    "ignores a message the line itself sent to a listed phone",
    async () => {
      const { db, writes } = fakeDb([CTO]);
      const routed = await routePrivateToProject(db, {
        ...message("CTO תבדוק"),
        outgoing: true,
      });
      assertEquals(routed, { handled: false });
      assertEquals(writes, []);
    },
  );

  await t.step(
    "ignores an outgoing message when the line phone is unknown (@lid sender)",
    async () => {
      const { db, writes } = fakeDb([CTO]);
      const routed = await routePrivateToProject(db, {
        ...message("CTO תבדוק"),
        linePhone: null,
        outgoing: true,
      });
      assertEquals(routed, { handled: false });
      assertEquals(writes, []);
    },
  );
});
