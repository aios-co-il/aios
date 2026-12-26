import { assertEquals } from "jsr:@std/assert@1";
import { authorizeLive, sha256Hex } from "./auth.ts";

const TOKEN = "a".repeat(40);
const NOW = Date.parse("2026-12-24T20:00:00Z");

async function dbWith(row: Record<string, unknown> | null) {
  const full = row && {
    id: "s1",
    tenant_id: "t1",
    status: "in_meeting",
    created_at: "2026-12-24T19:00:00Z",
    voice_mode: "live",
    voice_muted: false,
    voice_reply_count: 0,
    voice_live_token_hash: await sha256Hex(TOKEN),
    ...row,
  };
  return {
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: () => Promise.resolve({ data: full }) }),
      }),
    }),
  } as never;
}

Deno.test("the right secret of a live session is let in", async () => {
  const session = await authorizeLive(await dbWith({}), "s1", TOKEN, NOW);
  assertEquals(session?.id, "s1");
});

Deno.test(
  "a wrong secret, another mode, an ended or old session, or no row is refused",
  async () => {
    const wrong = await authorizeLive(
      await dbWith({}),
      "s1",
      "b".repeat(40),
      NOW,
    );
    assertEquals(wrong, null);
    assertEquals(
      await authorizeLive(
        await dbWith({ voice_mode: "turn" }),
        "s1",
        TOKEN,
        NOW,
      ),
      null,
    );
    assertEquals(
      await authorizeLive(
        await dbWith({ voice_live_token_hash: null }),
        "s1",
        TOKEN,
        NOW,
      ),
      null,
    );
    assertEquals(
      await authorizeLive(
        await dbWith({ status: "processing" }),
        "s1",
        TOKEN,
        NOW,
      ),
      null,
    );
    assertEquals(
      await authorizeLive(
        await dbWith({ created_at: "2026-12-24T01:00:00Z" }),
        "s1",
        TOKEN,
        NOW,
      ),
      null,
    );
    assertEquals(
      await authorizeLive(await dbWith(null), "s1", TOKEN, NOW),
      null,
    );
    assertEquals(await authorizeLive(await dbWith({}), 5, TOKEN, NOW), null);
    assertEquals(
      await authorizeLive(await dbWith({}), "s1", "short", NOW),
      null,
    );
  },
);
