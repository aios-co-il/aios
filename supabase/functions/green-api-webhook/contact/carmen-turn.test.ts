// A Green API line vouches for its owner's stored brain unless its Carmen role
// was guessed after a failed lookup (AIO-654). The turn itself needs Carmen's
// whole engine, so this reads the call as text, as _shared/carmen.test.ts
// does for the other webhooks.
import { assertEquals } from "jsr:@std/assert@1";

Deno.test("runCarmenTurn", async (t) => {
  await t.step(
    "vouches for the owner unless the role was guessed",
    async () => {
      const source = await Deno.readTextFile(
        new URL("./carmen-turn.ts", import.meta.url),
      );
      const calls = source.split("await handleCarmenMessage({").slice(1);

      assertEquals(calls.length, 1);
      assertEquals(
        /followOwnerBrain: !carmenRoleGuessed,/.test(calls[0].split("});")[0]),
        true,
      );
    },
  );
});
