// Only a private Manus chat follows the line owner's stored brain (AIO-654);
// a group may belong to another tenant, so it never does. The turn itself
// needs Carmen's whole engine, so this reads the call as text, as
// green-api-webhook/contact/carmen-turn.test.ts does.
import { assertEquals } from "jsr:@std/assert@1";

Deno.test("privateCarmenTurn", async (t) => {
  await t.step(
    "a private Manus chat vouches for the line's owner",
    async () => {
      const source = await Deno.readTextFile(
        new URL("./carmen-turn.ts", import.meta.url),
      );
      const calls = source.split("await handleCarmenMessage({").slice(1);

      assertEquals(
        calls.map((call) => /\bfollowOwnerBrain\b/.test(call.split("});")[0])),
        [true],
      );
    },
  );
});
