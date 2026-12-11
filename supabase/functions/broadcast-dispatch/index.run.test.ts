// Characterization of broadcast-dispatch's run: promoting, finishing, caps,
// pacing and stats. Each response and every request is pinned in a snapshot,
// so a move-only refactor must leave them unchanged.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  broadcast,
  count,
  dispatch,
  queue,
  working,
} from "./index.test-fixture.ts";
import {
  external,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const STREAM = { origin: "automation", audience_filter: {} };
const SENT = external("functions/v1/send-green-api-message", {
  messageId: "m-1",
});

Deno.test("broadcast-dispatch run", async (t) => {
  await t.step("answers a preflight", async () => {
    await assertSnapshot(t, await dispatch([], "OPTIONS"));
  });

  await t.step("promotes, finishes one-offs and skips streams", async () => {
    await assertSnapshot(
      t,
      await dispatch([
        rest("GET", "broadcasts", [
          { id: "b-stream", ...STREAM },
          {
            id: "b-done",
            origin: "manual",
            audience_filter: { source: "clients" },
          },
          {
            id: "b-busy",
            origin: "automation",
            audience_filter: { source: "leads" },
          },
        ]),
        count("b-done", 0),
        count("b-busy", 4),
      ]),
    );
  });

  await t.step("fails when the candidates cannot be read", async () => {
    await assertSnapshot(
      t,
      await dispatch([
        rest(
          "POST",
          "rpc/broadcast_dispatch_candidates",
          new Status(500, { message: "rpc down" }),
        ),
      ]),
    );
  });

  await t.step(
    "completes a candidate with nothing pending, keeps a stream",
    async () => {
      await assertSnapshot(
        t,
        await dispatch([
          rest("POST", "rpc/broadcast_dispatch_candidates", [
            broadcast(),
            broadcast({ id: "b-stream", ...STREAM }),
          ]),
          count("status=eq.pending", 0),
          count("", 0),
        ]),
      );
    },
  );

  await t.step("stops at the daily cap", async () => {
    await assertSnapshot(
      t,
      await dispatch([
        rest("POST", "rpc/broadcast_dispatch_candidates", [
          broadcast({ daily_cap: 2 }),
        ]),
        count("sent_at=gte", 2),
        count("", 3),
      ]),
    );
  });

  await t.step("skips a broadcast whose tenant has no slug", async () => {
    await assertSnapshot(
      t,
      await dispatch([
        rest("POST", "rpc/broadcast_dispatch_candidates", [broadcast()]),
        rest("GET", "tenants", [{ slug: null }]),
        count("", 1),
      ]),
    );
  });

  await t.step(
    "sends, skips opted-out, records failures and stats",
    async () => {
      await assertSnapshot(
        t,
        await dispatch([
          ...working(broadcast({ daily_cap: 2 }), 4, 1),
          queue(
            {
              id: "r1",
              entity_type: "lead",
              phone: "0521111111",
              contact_name: "Dana",
              attempts: 0,
            },
            { id: "r2", entity_type: "lead", phone: "0522222222", attempts: 1 },
            {
              id: "r3",
              entity_type: "lead",
              phone: "0523333333",
              vars: { name: "Avi" },
              attempts: 2,
            },
            { id: "r4", entity_type: "lead", phone: "0524444444" },
          ),
          rest("GET", "broadcast_opt_outs", [{ id: "o1" }], (c) =>
            c.url.includes("972522222222"),
          ),
          (call) =>
            call.url.includes("send-green-api-message")
              ? (call.body as { phoneNumber: string }).phoneNumber ===
                "0523333333"
                ? new Status(500, { error: "down" })
                : { messageId: "m-1" }
              : undefined,
          rest("GET", "broadcasts", [{ stats: { delivered: 1 } }], (c) =>
            c.url.includes("select=stats"),
          ),
        ]),
      );
    },
  );

  await t.step("keeps a stream sending once its queue is empty", async () => {
    await assertSnapshot(
      t,
      await dispatch([
        ...working(broadcast({ ...STREAM }), 1, 0),
        queue({ id: "r1", entity_type: "lead", phone: "0521111111" }),
        SENT,
      ]),
    );
  });
});
