import { assert, assertEquals } from "jsr:@std/assert@1";

import type { DbClient } from "../_shared/supabase-clients.ts";
import type { ChatTurn } from "./request.ts";
import { RETURNING_NOTE, saveLeadOnce } from "./save-lead.ts";

type Updates = Array<Record<string, unknown>>;

/** A query fake: the lead claim answers `status`; messages come back empty; updates are kept. */
function claimDb(status: string, updates: Updates): DbClient {
  function from() {
    const chain = {
      select: () => chain,
      update: (row: Record<string, unknown>) => {
        updates.push(row);
        return chain;
      },
      eq: () => chain,
      order: () => chain,
      limit: () => Promise.resolve({ data: [], error: null }),
      then: (resolve: (value: unknown) => void) =>
        resolve({ data: null, error: null }),
    };
    return chain;
  }
  return {
    from,
    rpc: () => Promise.resolve({ data: { status, alert: false }, error: null }),
  } as unknown as DbClient;
}

const ANSWER = {
  reply: "תודה",
  lead: { name: "דוד", phone: "0501234567", business: "מאפייה", need: "לידים" },
};
const TURN = { page: "/" } as ChatTurn;

/** Runs `body` with fetch answering like webhook-lead-intake, and returns the bodies it was sent. */
async function withIntake(
  answer: Record<string, unknown>,
  body: () => Promise<void>,
): Promise<Array<Record<string, unknown>>> {
  const sent: Array<Record<string, unknown>> = [];
  const original = globalThis.fetch;
  globalThis.fetch = ((_url: string, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)));
    return Promise.resolve(new Response(JSON.stringify(answer)));
  }) as typeof fetch;
  try {
    await body();
  } finally {
    globalThis.fetch = original;
  }
  return sent;
}

Deno.test(
  "a repeat phone updates the existing lead and gets its id",
  async () => {
    const updates: Updates = [];
    let leadId: string | null = null;
    const sent = await withIntake(
      { success: true, lead_id: "lead-1", duplicate: true },
      async () => {
        leadId = await saveLeadOnce(
          claimDb("duplicate", updates),
          "t1",
          "now",
          TURN,
          ANSWER,
        );
      },
    );
    assertEquals(leadId, "lead-1");
    assertEquals(sent.length, 1);
    assert(String(sent[0].notes).startsWith(RETURNING_NOTE));
    assertEquals(updates, [{ lead_id: "lead-1" }]);
  },
);

Deno.test("a new phone's notes carry no returning line", async () => {
  const sent = await withIntake({ success: true, lead_id: "lead-2" }, () =>
    saveLeadOnce(claimDb("ok", []), "t1", "now", TURN, ANSWER).then(() => {}),
  );
  assertEquals(sent.length, 1);
  assert(!String(sent[0].notes).includes(RETURNING_NOTE));
});

Deno.test("a refused claim sends nothing", async () => {
  const sent = await withIntake({}, () =>
    saveLeadOnce(claimDb("ip_limit", []), "t1", "now", TURN, ANSWER).then(
      () => {},
    ),
  );
  assertEquals(sent.length, 0);
});
