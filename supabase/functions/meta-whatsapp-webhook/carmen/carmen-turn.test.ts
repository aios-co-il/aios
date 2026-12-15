// A Meta line never vouches for its owner's stored brain: a shared line's
// Carmen answers as a grantee tenant's member. The turn needs Carmen's whole
// engine, so this reads the call as text, as _shared/carmen.test.ts does for
// the Manus webhook.
import { assertEquals } from "jsr:@std/assert@1";

Deno.test("runCarmenTurn", async (t) => {
  await t.step("does not vouch for the line's owner", async () => {
    const source = await Deno.readTextFile(
      new URL("./carmen-turn.ts", import.meta.url),
    );
    const calls = source.split("await handleCarmenMessage({").slice(1);

    assertEquals(calls.length, 1);
    assertEquals(/\bfollowOwnerBrain\b/.test(calls[0].split("});")[0]), false);
  });
});
