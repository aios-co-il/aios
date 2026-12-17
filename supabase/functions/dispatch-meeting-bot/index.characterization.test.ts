// Characterization of dispatch-meeting-bot: seeded callers, links, scopes,
// agencies, campaigners, session inserts and Recall answers
// (dmb-*.test-fixture.ts) go through the served handler at a fixed moment;
// every response, network call (raw bodies too, since the recorder masks
// times; reads sorted; writes in order) and log line is hashed into one digest.
//
// Digest is computed in a dedicated worker so this file's result does not depend
// on module-level state left by earlier files in `deno test supabase/functions`.
// Re-pin with: DMB_PRINT_DIGEST=1 DMB_RUNS=3000 deno test -A --no-check \
//   --node-modules-dir=none --filter "dispatch-meeting-bot keeps" supabase/functions
import { assertEquals } from "jsr:@std/assert@1";

import { dispatchMeetingBotDigest } from "./dmb-characterization-digest.ts";

const RUNS = Number(Deno.env.get("DMB_RUNS") ?? 3000);
const DIGEST =
  "ab78c3f7f6960929282e14763eca2192d66033c05e1c2207585a6024956a201a";

function digestInWorker(runs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("./dmb-characterization.worker.ts", import.meta.url),
      { type: "module" },
    );
    worker.onmessage = (event) => {
      worker.terminate();
      const data = event.data as {
        ok: boolean;
        digest?: string;
        error?: string;
      };
      if (data.ok && data.digest) {
        resolve(data.digest);
      } else {
        reject(new Error(data.error ?? "digest worker failed"));
      }
    };
    worker.onerror = (err) => {
      worker.terminate();
      reject(err.message);
    };
    worker.postMessage({ runs });
  });
}

Deno.test(
  "dispatch-meeting-bot keeps its behaviour",
  {
    sanitizeOps: false,
    sanitizeResources: false,
  },
  async () => {
    const digest = await digestInWorker(RUNS);
    if (Deno.env.get("DMB_PRINT_DIGEST") === "1") {
      console.log(`DMB_DIGEST=${digest}`);
      return;
    }
    assertEquals(digest, DIGEST);
  },
);

// Sanity: worker digest matches in-process computation (developer machines only).
Deno.test(
  "dispatch-meeting-bot digest worker matches in-process",
  { sanitizeOps: false, sanitizeResources: false },
  async () => {
    if (Deno.env.get("GITHUB_ACTIONS") === "true") {
      return;
    }
    const runs = Number(Deno.env.get("DMB_RUNS") ?? 50);
    const [isolated, inProcess] = await Promise.all([
      digestInWorker(runs),
      dispatchMeetingBotDigest(runs),
    ]);
    assertEquals(isolated, inProcess);
  },
);
