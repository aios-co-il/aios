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
    "still parks a refused message for a named project",
    async () => {
      const { db } = fakeDb([CTO, LILO]);
      const calls: Array<string> = [];
      const spied = Object.assign(Object.create(db), {
        rpc: (name: string) => {
          calls.push(name);
          return Promise.resolve({ data: false, error: null });
        },
      });
      Deno.env.set("CLAUDE_SESSION_WORKER", "1");
      let routed;
      try {
        routed = await routePrivateToProject(
          spied,
          message("CTO תבדוק את ה-CI"),
        );
      } finally {
        Deno.env.delete("CLAUDE_SESSION_WORKER");
      }

      assert(routed.handled);
      assert(calls.includes("carmen_project_park_request"));
    },
  );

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

  await t.step(
    "leaves a failed voice note to Carmen's resend prompt (aios#1672)",
    async () => {
      const { db, writes } = fakeDb([CTO, LILO], { workerSends: true });
      Deno.env.set("CLAUDE_SESSION_WORKER", "1");
      let routed;
      try {
        routed = await routePrivateToProject(
          db,
          message("[הודעת קול · transcription_failed]"),
        );
      } finally {
        Deno.env.delete("CLAUDE_SESSION_WORKER");
      }

      assertEquals(routed, { handled: false });
      assertEquals(writes, []);
    },
  );
});
