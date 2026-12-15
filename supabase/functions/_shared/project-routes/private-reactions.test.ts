import { assert, assertEquals } from "jsr:@std/assert@1";
import { routePrivateToProject } from "./private.ts";
import { CTO, fakeDb, inbound, message } from "./private.test-fixture.ts";

Deno.test("routePrivateToProject reactions and quotes", async (t) => {
  await t.step(
    "reacts 👀 then ❌ and says why when the hand-off fails",
    async () => {
      const { db } = fakeDb([CTO]);
      const { handle, reactions } = inbound();
      const routed = await routePrivateToProject(db, {
        ...message("CTO תבדוק"),
        inbound: handle,
      });
      assert(routed.handled);
      assertEquals(reactions, ["👀", "❌"]);
      assert(routed.ack.includes("CTO"));
    },
  );

  await t.step(
    "puts 👀 on a listed phone's message that goes on to Carmen",
    async () => {
      const { db } = fakeDb([CTO]);
      const { handle, reactions } = inbound();
      const routed = await routePrivateToProject(db, {
        ...message("כרמן מה שלומך?"),
        inbound: handle,
      });
      assertEquals(routed, { handled: false });
      assertEquals(reactions, ["👀"]);
      assert(handle.seen);
    },
  );

  await t.step("never reacts to an unlisted phone's message", async () => {
    const { db } = fakeDb([CTO]);
    const { handle, reactions } = inbound();
    await routePrivateToProject(db, {
      ...message("שלום", "972509999999"),
      inbound: handle,
    });
    assertEquals(reactions, []);
  });

  await t.step("never reacts to the line's own message", async () => {
    const { db } = fakeDb([CTO]);
    const { handle, reactions } = inbound();
    await routePrivateToProject(db, {
      ...message("CTO תבדוק"),
      linePhone: "972521234567",
      outgoing: true,
      inbound: handle,
    });
    assertEquals(reactions, []);
  });

  await t.step(
    "sends a reply quoting a project's answer to that project",
    async () => {
      const { db, writes } = fakeDb([CTO]);
      const { handle } = inbound("🛠️ *CTO*\nה-CI ירוק");
      const routed = await routePrivateToProject(db, {
        ...message("ומה עם ה-deploy?"),
        inbound: handle,
      });
      assert(routed.handled);
      assertEquals(routed.provider, "project");
      assert(writes.includes("ai_conversations"));
    },
  );

  await t.step(
    "leaves a reply that quotes a project but names Carmen to Carmen",
    async () => {
      const { db, focus } = fakeDb([CTO]);
      await routePrivateToProject(db, message("CTO תבדוק"));
      const { handle } = inbound("🛠️ *CTO*\nה-CI ירוק");
      const routed = await routePrivateToProject(db, {
        ...message("כרמן, מה יש לי היום?"),
        inbound: handle,
      });
      assertEquals(routed, { handled: false });
      assertEquals(focus.has("whatsapp:972521234567"), false);
    },
  );

  await t.step("leaves a reply quoting Carmen to Carmen", async () => {
    const { db } = fakeDb([CTO]);
    const { handle } = inbound("הנה הסיכום של היום");
    const routed = await routePrivateToProject(db, {
      ...message("תודה"),
      inbound: handle,
    });
    assertEquals(routed, { handled: false });
  });
});
