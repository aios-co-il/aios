import { assertEquals } from "jsr:@std/assert@1";
import {
  routeToTenantClaude,
  type TenantClaudeMessage,
} from "./whatsapp-route.ts";
import { fakeDb, message } from "./whatsapp-route.test-fixture.ts";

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
    });
  },
);
