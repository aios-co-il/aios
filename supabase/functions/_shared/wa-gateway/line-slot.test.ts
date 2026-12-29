import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import type { DbClient } from "../supabase-clients.ts";
import { LIST_SEND_GAP, waitForLineSlot } from "./line-slot.ts";

/** Asks for a slot from a line that answers `reply`; returns what it slept. */
async function ask(reply: { data: number | null; error: unknown }) {
  const slept: Array<number> = [];
  const db = {
    rpc: () => Promise.resolve(reply),
  } as unknown as Pick<DbClient, "rpc">;
  const ready = await waitForLineSlot(db, "line", LIST_SEND_GAP, 40_000, (ms) =>
    Promise.resolve(slept.push(ms)),
  );
  return { ready, slept };
}

Deno.test("waits as long as the line says", async () => {
  assertEquals(await ask({ data: 12_500, error: null }), {
    ready: true,
    slept: [12_500],
  });
});

Deno.test("does not sleep when the line is free", async () => {
  assertEquals(await ask({ data: 0, error: null }), { ready: true, slept: [] });
});

Deno.test("a busy line is not ready", async () => {
  assertEquals(await ask({ data: null, error: null }), {
    ready: false,
    slept: [],
  });
});

Deno.test("a failed reservation throws", async () => {
  await assertRejects(() => ask({ data: null, error: new Error("down") }));
});
