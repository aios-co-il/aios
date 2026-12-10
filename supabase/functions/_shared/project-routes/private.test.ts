import { assert, assertEquals } from "jsr:@std/assert@1";
import { routePrivateToProject } from "./private.ts";
import { CTO, fakeDb, message } from "./private.test-fixture.ts";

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

  await t.step(
    "marks a voice note's request so its answer is spoken",
    async () => {
      const { db, rows } = fakeDb([CTO]);
      Deno.env.set("CLAUDE_SESSION_WORKER", "1");
      let spoken, written;
      try {
        spoken = await routePrivateToProject(
          db,
          message("🎤 CTO תבדוק את ה-CI"),
        );
        written = await routePrivateToProject(db, message("CTO תבדוק"));
      } finally {
        Deno.env.delete("CLAUDE_SESSION_WORKER");
      }

      const requests = rows
        .filter((entry) => entry.table === "carmen_project_requests")
        .map(
          (entry) =>
            (entry.row as { reply_whatsapp: Record<string, unknown> })
              .reply_whatsapp,
        );
      assert(spoken.handled && written.handled);
      assertEquals(
        requests.map((target) => target.voice_note),
        [true, undefined],
      );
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

  await t.step(
    "shares the message's picture with the project it goes to",
    async () => {
      const { db, uploads } = fakeDb([CTO]);
      const routed = await routePrivateToProject(db, {
        ...message("CTO מה רואים בצילום?"),
        picture: {
          read: () =>
            Promise.resolve({
              ok: true,
              bytes: new Uint8Array([1]),
              mime: "image/png",
            }),
        },
      });
      assert(routed.handled);
      assertEquals(uploads.length, 1);
      assert(uploads[0].startsWith("project-files/tenant/"));
    },
  );

  await t.step(
    "never reads the picture of a message Carmen keeps",
    async () => {
      const { db, uploads } = fakeDb([CTO]);
      let read = false;
      await routePrivateToProject(db, {
        ...message("שלום"),
        picture: {
          read: () => {
            read = true;
            return Promise.resolve({ ok: false, refusal: "download_failed" });
          },
        },
      });
      assertEquals(read, false);
      assertEquals(uploads, []);
    },
  );
});

Deno.test("a private chat stays with its project (focus)", async (t) => {
  await t.step(
    "a follow-up without the project's word goes to the project, not Carmen",
    async () => {
      const { db, focus } = fakeDb([CTO]);
      assert((await routePrivateToProject(db, message("CTO תבדוק"))).handled);
      assertEquals(focus.get("whatsapp:972521234567")?.route_id, CTO.id);
      const followUp = await routePrivateToProject(db, message("ומה עם ה-PR?"));
      assert(followUp.handled);
      assertEquals(followUp.provider, "project");
    },
  );

  await t.step("naming Carmen returns the chat to her", async () => {
    const { db, focus } = fakeDb([CTO]);
    await routePrivateToProject(db, message("CTO תבדוק"));
    assertEquals(
      await routePrivateToProject(db, message("כרמן, מה יש לי היום?")),
      { handled: false },
    );
    assertEquals(focus.has("whatsapp:972521234567"), false);
    assertEquals(await routePrivateToProject(db, message("ומחר?")), {
      handled: false,
    });
  });

  await t.step("after 30 quiet minutes Carmen answers again", async () => {
    const { db, focus } = fakeDb([CTO]);
    focus.set("whatsapp:972521234567", {
      route_id: CTO.id,
      updated_at: new Date(Date.now() - 31 * 60_000).toISOString(),
    });
    assertEquals(await routePrivateToProject(db, message("ומה עם ה-PR?")), {
      handled: false,
    });
  });
});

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
