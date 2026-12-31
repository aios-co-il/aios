// A run that reaches the platform's limit of nested function calls: the
// refused recipient goes back to the queue and nobody is sent to twice.
import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";

import {
  rest,
  Status,
  type Call,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import {
  broadcast,
  count,
  dispatch,
  lineWaits,
  TENANT,
} from "./index.test-fixture.ts";

const CALLS_PER_RUN = 30;
const EMAIL = { channel: "email", subject: "Hi", body_text: "שלום" };
const MANUS_TEXT = { provider: "manus_wa" };
const MANUS_FILE = {
  provider: "manus_wa",
  media_url: "https://cdn.test/a.jpg",
};

/** The platform's error, which names itself only by its class. */
class RateLimitError extends Error {}

type Row = {
  id: string;
  tenant_id: string;
  entity_type: string;
  entity_id: string;
  email: string;
  phone: string;
  status: string;
  attempts: number;
  error?: string;
};

/** `total` waiting recipients, each its own person. */
function waiting(total: number, entityType: string): Array<Row> {
  return Array.from({ length: total }, (_, i) => ({
    id: `r${i + 1}`,
    tenant_id: TENANT,
    entity_type: entityType,
    entity_id: `e${i + 1}`,
    email: `p${i + 1}@example.com`,
    phone: `9725200000${String(i + 1).padStart(2, "0")}`,
    status: "pending",
    attempts: 0,
  }));
}

/** claim_broadcast_recipient and the recipient updates, kept in `rows`. */
function storedQueue(rows: Array<Row>): Array<Route> {
  return [
    rest("POST", "rpc/claim_broadcast_recipient", () => {
      const next = rows.find((r) => r.status === "pending" && r.attempts === 0);
      if (!next) {
        return [];
      }
      next.attempts = 1;
      return [{ ...next }];
    }),
    rest("PATCH", "broadcast_recipients", (call: Call) => {
      const filters = [...new URL(call.url).searchParams].filter(([, value]) =>
        value.startsWith("eq."),
      );
      const matched = rows.filter((row) =>
        filters.every(
          ([key, value]) => String(row[key as keyof Row]) === value.slice(3),
        ),
      );
      matched.forEach((row) => Object.assign(row, call.body));
      return [];
    }),
  ];
}

/** Answers nested function calls until `allowed` are used, then throws. */
function nestedCalls(allowed: number, reached: Array<string>): Route {
  let left = allowed;
  return (call) => {
    if (!call.url.includes("/functions/v1/send-")) {
      return undefined;
    }
    if (left === 0) {
      throw new RateLimitError("Rate limit exceeded for trace");
    }
    left -= 1;
    const body = call.body as Record<string, string>;
    reached.push(body.to ?? body.phoneNumber ?? body.groupId);
    return { success: true, id: "m-1", messageId: "m-1" };
  };
}

/** One run over `rows`, whose nested calls end after `allowed`. */
function run(
  overrides: Record<string, unknown>,
  rows: Array<Row>,
  reached: Array<string>,
  { allowed = CALLS_PER_RUN, first = [] as Array<Route> } = {},
) {
  return dispatch([
    ...first,
    nestedCalls(allowed, reached),
    rest("POST", "rpc/broadcast_dispatch_candidates", [
      broadcast(overrides),
      broadcast({ ...overrides, id: "b-next" }),
    ]),
    rest("GET", "tenants", [{ slug: "acme" }]),
    count("status=eq.pending", 1),
    count("", 0),
    lineWaits(0),
    ...storedQueue(rows),
  ]);
}

/** An email whose connection dropped: nobody knows whether it went out. */
function lostConnection(call: Call): undefined {
  if (call.url.includes("send-resend-email")) {
    throw new TypeError("connection reset");
  }
}

describe("broadcast-dispatch at the nested-call limit", () => {
  it("leaves recipient 31 waiting, ends the run, and sends each of 50 once", async () => {
    const rows = waiting(50, "lead");
    const reached: Array<string> = [];

    const limited = await run(EMAIL, rows, reached);

    assertEquals(limited.status, 200);
    assertEquals(reached.length, CALLS_PER_RUN);
    assertEquals([rows[30].status, rows[30].attempts], ["pending", 0]);
    assertEquals(
      (limited.body as { summary: Array<unknown> }).summary.length,
      1,
    );

    await run(EMAIL, rows, reached);

    assertEquals(
      reached,
      rows.map((row) => row.email),
    );
    assertEquals(new Set(rows.map((row) => row.status)), new Set(["sent"]));
  });

  for (const [name, overrides, entityType] of [
    ["contact text", MANUS_TEXT, "lead"],
    ["contact file", MANUS_FILE, "lead"],
    ["group text", MANUS_TEXT, "wa_group"],
    ["Green contact text", {}, "lead"],
  ] as const) {
    it(`gives a refused WhatsApp ${name} back to the queue`, async () => {
      const rows = waiting(2, entityType);
      const reached: Array<string> = [];

      await run(overrides, rows, reached, { allowed: 1 });

      assertEquals(reached.length, 1);
      assertEquals(rows[0].status, "sent");
      assertEquals([rows[1].status, rows[1].attempts], ["pending", 0]);
    });
  }

  it("keeps the claim when any other error is thrown, as the email may be out", async () => {
    const rows = waiting(2, "lead");

    const failed = await run(EMAIL, rows, [], { first: [lostConnection] });

    assertEquals(failed.status, 500);
    assertEquals([rows[0].status, rows[0].attempts], ["pending", 1]);
    assertEquals(rows[1].attempts, 0);
  });

  it("keeps the claim when giving it back fails", async () => {
    const rows = waiting(2, "lead");
    const refused = rest(
      "PATCH",
      "broadcast_recipients",
      new Status(500, { message: "down" }),
      (call) => (call.body as Partial<Row>).attempts === 0,
    );

    const ended = await run(EMAIL, rows, [], { allowed: 0, first: [refused] });

    assertEquals(ended.status, 200);
    assertEquals([rows[0].status, rows[0].attempts], ["pending", 1]);
    assertEquals(rows[1].attempts, 0);
  });
});
