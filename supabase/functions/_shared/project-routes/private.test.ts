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
