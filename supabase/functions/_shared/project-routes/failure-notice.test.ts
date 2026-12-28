/** One failure of a route is told in words once, and a delivered message ends it. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { routePrivateToProject } from "./private.ts";
import { CTO, fakeDb, inbound, message } from "./private.test-fixture.ts";
import type { DbClient } from "../supabase-clients.ts";

/** Routes one message for CTO; `firstFailure` is what carmen_project_park_request answers. */
async function route(options: {
  workerSends?: boolean;
  firstFailure?: boolean;
  reacts?: boolean;
}) {
  const { db, rows } = fakeDb([CTO], { workerSends: options.workerSends });
  const spied = Object.assign(Object.create(db), {
    rpc: (name: string) =>
      Promise.resolve({
        data:
          name === "carmen_project_park_request" &&
          options.firstFailure === true,
        error: null,
      }),
  }) as DbClient;
  const { handle, reactions } = inbound();
  Deno.env.set("CLAUDE_SESSION_WORKER", "1");
  try {
    const routed = await routePrivateToProject(spied, {
      ...message("CTO תבדוק את ה-CI"),
      inbound: options.reacts === false ? null : handle,
    });
    assert(routed.handled);
    return { ack: routed.ack, reactions, rows };
  } finally {
    Deno.env.delete("CLAUDE_SESSION_WORKER");
  }
}

Deno.test(
  "the first parked message of a failure is told in words",
  async () => {
    const { ack, reactions } = await route({ firstFailure: true });

    assert(ack.includes("ההעברה לפרויקט נכשלה"));
    assertEquals(reactions, ["👀", "❌"]);
  },
);

Deno.test("the next one only gets ❌", async () => {
  const { ack, reactions } = await route({ firstFailure: false });

  assertEquals(ack, "");
  assertEquals(reactions, ["👀", "❌"]);
});

Deno.test(
  "the next one is told in words where no reaction landed",
  async () => {
    const { ack } = await route({ firstFailure: false, reacts: false });

    assert(ack.includes("ההעברה לפרויקט נכשלה"));
  },
);

Deno.test("a delivered message ends the route's failure", async () => {
  const { rows } = await route({ workerSends: true });

  const cleared = rows.filter(
    (entry) => entry.table === "carmen_project_routes",
  );
  assertEquals(
    cleared.map((entry) => entry.row),
    [{ session_failed_at: null }],
  );
});
