// Characterization of update-calendar-event: 400 seeded callers, bodies, calendar
// tokens, refresh and Google answers (add-calendar-event/event-world.test-fixture.ts)
// go through the served handler; the digest of every response, network call
// and log line was pinned on the handler before it was split.
import { assertEquals } from "jsr:@std/assert@1";
import { stdServedHandler } from "../create-org-for-client/std-served-handler.test-fixture.ts";
import {
  eventDigest,
  setEventEnv,
} from "../add-calendar-event/event-char-run.test-fixture.ts";

const RUNS = Number(Deno.env.get("EVENT_RUNS") ?? 400);
const DIGEST =
  "79e06a990b609dbd1bf3de5ccd0a415435efd54d3320710defe1d03d2ee1d4c5";

Deno.test({
  name: "update-calendar-event keeps its behaviour",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    setEventEnv();
    const handler = await stdServedHandler(() => import("./index.ts"));
    const digest = await eventDigest(handler, "update", RUNS);
    if (Deno.env.get("EVENT_RUNS") === undefined) {
      assertEquals(digest, DIGEST);
    } else {
      console.log("digest", digest);
    }
  },
});
