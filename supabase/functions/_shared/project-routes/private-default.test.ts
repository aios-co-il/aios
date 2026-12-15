/** The owner's default project for private WhatsApp messages (aios#1736). */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { routePrivateToProject } from "./private.ts";
import { CTO, fakeDb, message } from "./private.test-fixture.ts";

Deno.test("the owner's default project (aios#1736)", async (t) => {
  const LILO = {
    ...CTO,
    id: "route-lilo",
    trigger_word: "לילו",
    label: "לילו",
    is_default: true,
  };

  await t.step("takes a message that names no project", async () => {
    const { db, rows } = fakeDb([CTO, LILO], { workerSends: true });
    Deno.env.set("CLAUDE_SESSION_WORKER", "1");
    let routed;
    try {
      routed = await routePrivateToProject(db, message("מה יש לי היום?"));
    } finally {
      Deno.env.delete("CLAUDE_SESSION_WORKER");
    }

    const request = rows.find(
      (entry) => entry.table === "carmen_project_requests",
    );
    assert(routed.handled);
    assertEquals((request?.row as { route_id: string }).route_id, LILO.id);
  });

  await t.step(
    "leaves the message to Carmen when it cannot take it",
    async () => {
      // No claude-session worker here: every hand-off fails.
      const { db } = fakeDb([CTO, LILO]);

      const routed = await routePrivateToProject(db, message("מה יש לי היום?"));

      assertEquals(routed, { handled: false });
    },
  );

  await t.step(
    "leaves the message to Carmen, unparked, when the session refuses it",
    async () => {
      // The worker runs but never reports a send: the session refused the message.
      const { db } = fakeDb([CTO, LILO]);
      const calls: Array<string> = [];
      const spied = Object.assign(Object.create(db), {
        rpc: (name: string) => {
          calls.push(name);
          return Promise.resolve({ data: null, error: null });
        },
      });
      Deno.env.set("CLAUDE_SESSION_WORKER", "1");
      let routed;
      try {
        routed = await routePrivateToProject(spied, message("מה יש לי היום?"));
      } finally {
        Deno.env.delete("CLAUDE_SESSION_WORKER");
      }

      assertEquals(routed, { handled: false });
      assert(!calls.includes("carmen_project_park_request"));
    },
  );

  await t.step(
    "still parks a refused message for a named project when the Grok fallback is off",
    async () => {
      const calls = await refusedNamedMessage("off");
      assert(calls.includes("carmen_project_park_request"));
    },
  );

  await t.step(
    "does not park a refused named message while Grok can take it",
    async () => {
      const calls = await refusedNamedMessage(undefined);
      assert(!calls.includes("carmen_project_park_request"));
    },
  );

  /** Sends "CTO …" into a session that refuses it; returns the RPCs called. */
  async function refusedNamedMessage(
    fallback: string | undefined,
  ): Promise<Array<string>> {
    const { db } = fakeDb([CTO, LILO]);
    const calls: Array<string> = [];
    const spied = Object.assign(Object.create(db), {
      rpc: (name: string) => {
        calls.push(name);
        return Promise.resolve({ data: false, error: null });
      },
    });
    Deno.env.set("CLAUDE_SESSION_WORKER", "1");
    if (fallback) {
      Deno.env.set("WA_GROK_FALLBACK", fallback);
    }
    try {
      const routed = await routePrivateToProject(
        spied,
        message("CTO תבדוק את ה-CI"),
      );
      assert(routed.handled);
    } finally {
      Deno.env.delete("CLAUDE_SESSION_WORKER");
      Deno.env.delete("WA_GROK_FALLBACK");
    }
    return calls;
  }

  await t.step("never on a line where Carmen does not answer", async () => {
    const { db, writes } = fakeDb([CTO, LILO], { workerSends: true });

    const routed = await routePrivateToProject(db, {
      ...message("מה יש לי היום?"),
      carmenLine: false,
    });

    assertEquals(routed, { handled: false });
    assertEquals(writes, []);
  });

  await t.step("leaves a message named for Carmen to her", async () => {
    const { db, writes } = fakeDb([CTO, LILO]);

    const routed = await routePrivateToProject(db, message("כרמן, מה המצב?"));

    assertEquals(routed, { handled: false });
    assertEquals(writes, []);
  });
});
