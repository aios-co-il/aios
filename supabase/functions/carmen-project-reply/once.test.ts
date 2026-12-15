import { assertEquals } from "jsr:@std/assert@1";
import { claimReply } from "./once.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

/** A database whose claim insert answers with `code`, recording each key. */
function claimDb(code: string | null) {
  const keys: Array<string> = [];
  const sb = {
    from: () => ({
      insert: (row: { external_message_id: string }) => {
        keys.push(row.external_message_id);
        return Promise.resolve({
          error: code ? { code, message: code } : null,
        });
      },
    }),
  } as unknown as DbClient;
  return { sb, keys };
}

const REQUEST = { id: "req-1", tenant_id: "tenant" };

Deno.test("claimReply", async (t) => {
  await t.step("claims the request and the answer's digest", async () => {
    const { sb, keys } = claimDb(null);
    assertEquals(await claimReply(sb, REQUEST, "שלום"), true);
    await claimReply(sb, REQUEST, " שלום ");
    assertEquals(keys[0].startsWith("req-1:"), true);
    assertEquals(keys[0], keys[1]);
  });
  await t.step("refuses a resend of the same answer", async () => {
    const { sb } = claimDb("23505");
    assertEquals(await claimReply(sb, REQUEST, "שלום"), false);
  });
  await t.step("still sends when the claim fails otherwise", async () => {
    const { sb } = claimDb("XX000");
    const log = console.error;
    console.error = () => {};
    assertEquals(await claimReply(sb, REQUEST, "שלום"), true);
    console.error = log;
  });
});
