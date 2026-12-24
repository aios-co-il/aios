import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../supabase-clients.ts";
import { routePrivateMessage } from "./private.ts";
import { fakeDb, message } from "./private.test-fixture.ts";

/** A database fake: an org whose own Claude is on this line, and whose fire fails. */
function orgClaudeDb(): DbClient {
  const base = fakeDb([]).db;
  const route = {
    id: "r1",
    wake_word: "זומי",
    allowed_phones: ["972521234567"],
    link: { integration_id: "line", user_id: "dani" },
  };
  const answers: Record<string, unknown> = {
    tenant_claude_settings: { claude_byo_enabled: true },
    tenant_claude_routes: [route],
  };
  return {
    from: (table: "tenant_claude_settings") => {
      const data = answers[table];
      if (!data) {
        return base.from(table);
      }
      const chain = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: () => Promise.resolve({ data, error: null }),
        then: (resolve: (value: unknown) => unknown) =>
          resolve({ data, error: null }),
      };
      return chain;
    },
    rpc: () => Promise.resolve({ data: null, error: { message: "no key" } }),
  } as unknown as DbClient;
}

/** Runs the failing message on a line of this user and returns who sent the ack. */
async function ackSender(connectionUserId: string | null): Promise<unknown> {
  const realFetch = globalThis.fetch;
  const bodies: Array<Record<string, unknown>> = [];
  globalThis.fetch = (_url, init) => {
    bodies.push(JSON.parse(String(init?.body)));
    return Promise.resolve(Response.json({ success: true }));
  };
  try {
    await routePrivateMessage(orgClaudeDb(), {
      ...message("זומי, בדיקה"),
      connectionUserId,
    });
  } finally {
    globalThis.fetch = realFetch;
  }
  assertEquals(bodies.length, 1);
  assertEquals(bodies[0].tenantId, "tenant");
  return bodies[0].senderUserId;
}

Deno.test("a failed org Claude hand-off is told on every line", async () => {
  // A line of the whole org has no user: whoever connected the routine sends the ack.
  assertEquals(await ackSender(null), "dani");
  assertEquals(await ackSender("line-owner"), "line-owner");
});
