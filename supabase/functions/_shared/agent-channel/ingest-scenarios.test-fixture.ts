// Seeded scenarios for ingest.characterization.test.ts: the callback payload,
// stored rows and failures of each run.

import type { Scenario } from "./direct-network.test-fixture.ts";
import { pick, prng, type Rand } from "./direct-worlds.test-fixture.ts";
import { ingestFailures, ingestRows } from "./ingest-worlds.test-fixture.ts";

/** A callback payload as agent-channel-callback and the MCP tools pass it. */
function payload(r: Rand): Record<string, unknown> {
  return {
    content: pick(r, [
      "Done: https://github.com/x/y/pull/7",
      "  answer  ",
      "תשובה",
      "PR: https://github.com/x/y/pull/9 ready",
      "",
    ]),
    conversation_id: pick(r, ["c1", "c1", "c1", "c2", "c2", undefined]),
    session_id: pick(r, [undefined, "sess-1", "sess-x"]),
    origin: pick(r, [
      undefined,
      "cursor",
      "grok",
      "claude",
      "codex",
      "internal",
      "parliament",
      "bogus",
    ]),
    tenant_id: pick(r, [undefined, undefined, "t1", "t2"]),
    event_type: pick(r, [undefined, "message", "progress", "approval_request"]),
    speaker: pick(r, [undefined, "cursor"]),
    external_message_id: pick(r, [undefined, "ext-1"]),
    idempotency_key: pick(r, [undefined, "idem-1"]),
    parliament_round: pick(r, [undefined, 1, 2]),
    metadata: pick(r, [
      undefined,
      {},
      { dev_task_id: "dt-1" },
      { parliament_run_id: "run-1" },
    ]),
  };
}

/** Scenario number `seed`, the same on every run. */
export function scenario(seed: number): Scenario {
  const r = prng(seed + 23);
  const options = { payload: payload(r), conflict: r() < 0.2 };
  return {
    fn: "ingest",
    provider: "cursor",
    options,
    ctx: {},
    env: {},
    rows: ingestRows(r),
    answers: {},
    fail: ingestFailures(r),
  };
}
