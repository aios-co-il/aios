import { assertEquals } from "jsr:@std/assert@1";

import type { DbClient } from "../_shared/supabase-clients.ts";
import type { ChatTurn } from "./request.ts";
import { saveLeadOnce } from "./save-lead.ts";

type Row = Record<string, unknown>;

/** A tiny query fake: rpc says "duplicate"; selects filter rows by every eq and the not-null. */
function duplicateDb(sessions: Array<Row>): DbClient {
  function from() {
    const filters: Array<[string, unknown]> = [];
    let notNull: string | null = null;
    const chain = {
      select: () => chain,
      eq: (col: string, value: unknown) => {
        filters.push([col, value]);
        return chain;
      },
      not: (col: string) => {
        notNull = col;
        return chain;
      },
      order: () => chain,
      limit: () => chain,
      maybeSingle: () => {
        const row = sessions.find(
          (r) =>
            filters.every(([c, v]) => r[c] === v) &&
            (notNull === null || r[notNull] != null),
        );
        return Promise.resolve({ data: row ?? null, error: null });
      },
    };
    return chain;
  }
  return {
    from,
    rpc: () => Promise.resolve({ data: { status: "duplicate" }, error: null }),
  } as unknown as DbClient;
}

const ANSWER = {
  reply: "תודה",
  lead: { name: "דוד", phone: "0501234567", business: "מאפייה", need: "לידים" },
};
const TURN = {} as ChatTurn;
const PHONE = "0501234567";

Deno.test(
  "a repeat phone from the same network gets the earlier lead",
  async () => {
    const db = duplicateDb([
      { id: "now", tenant_id: "t1", ip_hash: "net-a" },
      {
        id: "old",
        tenant_id: "t1",
        ip_hash: "net-a",
        lead_phone: PHONE,
        lead_id: "lead-1",
      },
    ]);
    assertEquals(await saveLeadOnce(db, "t1", "now", TURN, ANSWER), "lead-1");
  },
);

Deno.test(
  "a repeat phone from another network gets no lead to add answers to",
  async () => {
    const db = duplicateDb([
      { id: "now", tenant_id: "t1", ip_hash: "net-b" },
      {
        id: "old",
        tenant_id: "t1",
        ip_hash: "net-a",
        lead_phone: PHONE,
        lead_id: "lead-1",
      },
    ]);
    assertEquals(await saveLeadOnce(db, "t1", "now", TURN, ANSWER), null);
  },
);
