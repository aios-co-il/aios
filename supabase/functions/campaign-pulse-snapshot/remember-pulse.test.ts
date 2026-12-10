import { assertEquals } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../_shared/database.types.ts";
import { rememberPulseDigest } from "./remember-pulse.ts";

const db = createClient<Database>("http://localhost:54321", "test-key");

function recorder() {
  const saved: Array<{ userId: string; kind: string; content: string }> = [];
  const remember = (
    _db: unknown,
    item: { userId: string; kind: string; content: string },
  ) => {
    saved.push(item);
    return Promise.resolve(true);
  };
  return { saved, remember: remember as never };
}

Deno.test("rememberPulseDigest", async (t) => {
  await t.step("saves the digest once per recipient with a login", async () => {
    const { saved, remember } = recorder();
    const count = await rememberPulseDigest(
      db,
      {
        tenantId: "t1",
        recipients: [
          { user_id: "u1" },
          { user_id: "u1" },
          {},
          { user_id: "u2" },
        ],
        digest: "🩺 *בדיקת דופק הושלמה*",
        fullOrg: true,
      },
      remember,
    );
    assertEquals(count, 2);
    assertEquals(
      saved.map((item) => [item.userId, item.kind]),
      [
        ["u1", "pulse"],
        ["u2", "pulse"],
      ],
    );
  });

  await t.step("a preview or one-campaigner run saves nothing", async () => {
    const { saved, remember } = recorder();
    await rememberPulseDigest(
      db,
      {
        tenantId: "t1",
        recipients: [{ user_id: "u1" }],
        digest: "x",
        fullOrg: false,
      },
      remember,
    );
    assertEquals(saved, []);
  });
});
