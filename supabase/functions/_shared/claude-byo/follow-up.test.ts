import { assertEquals } from "jsr:@std/assert@1";
import { followedRoute } from "./follow-up.ts";
import {
  routeToTenantClaude,
  type TenantClaudeMessage,
} from "./whatsapp-route.ts";
import { ago, fakeDb, message } from "./whatsapp-route.test-fixture.ts";

Deno.test(
  "on the routine's own line its people need no wake word",
  async (t) => {
    /** What reaches the routine from a first message, with no request before it. */
    async function firedBy(msg: TenantClaudeMessage, line?: string) {
      const { db, fired } = fakeDb({ wakeWord: "זומי", line });
      await routeToTenantClaude(db, msg);
      return fired;
    }
    const misheard = message("🎤 היי זיוני, מה שלומך?");

    await t.step("a misheard voice note arrives whole", async () => {
      assertEquals(await firedBy(misheard, "line"), [
        "(תמלול של הודעה קולית) 🎤 היי זיוני, מה שלומך?",
      ]);
    });

    await t.step("a routine without a line still needs the word", async () => {
      assertEquals(await firedBy(misheard), []);
    });

    await t.step("Carmen's messages and other phones stay out", async () => {
      const stranger = { ...misheard, senderPhone: "972509999999" };
      assertEquals(await firedBy(stranger, "line"), []);
      assertEquals(await firedBy(message("כרמן, מה השעה?"), "line"), []);
      assertEquals(await firedBy(message("הי כרמן, מה השעה?"), "line"), []);
      assertEquals(await firedBy(message("היי כרמן, מה השעה?"), "line"), []);
    });
  },
);

Deno.test(
  "a line with two routines stays with the one the chat used last",
  async () => {
    const link = { integration_id: "line", user_id: "u" };
    const routes = ["r1", "r2"].map((id) => ({
      id,
      wake_word: id,
      allowed_phones: ["972501234567"],
      link,
    }));
    const last = {
      route_id: "r2",
      created_at: ago(5),
      replied_at: null,
      follow_up_ended_at: null,
    };

    const { db } = fakeDb({ last });
    const hit = await followedRoute(db, message("ומה עוד?"), routes);

    assertEquals(hit?.route?.id, "r2");

    const unread = fakeDb({ lastError: "down" }).db;
    const unknown = await followedRoute(unread, message("ומה עוד?"), routes);
    assertEquals(unknown, { route: null, ackUserId: "u" });
  },
);
