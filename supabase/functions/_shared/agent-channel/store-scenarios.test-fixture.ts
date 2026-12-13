// Seeded scenarios for store.characterization.test.ts: which store.ts
// function runs, with which arguments, stored rows and failures.

import type { Scenario } from "./direct-network.test-fixture.ts";
import { pick, prng, type Rand } from "./direct-worlds.test-fixture.ts";
import {
  sessionRow,
  storeFailures,
  storeRows,
} from "./store-worlds.test-fixture.ts";

const FNS = [
  "access",
  "carmen",
  "routes",
  "loadRoute",
  "conversation",
  "status",
  "insert",
  "findMessage",
  "running",
  "latest",
  "upsert",
  "complete",
  "loadSession",
  "callbackSession",
  "log",
  "duplicate",
];

function args(r: Rand): Record<string, unknown> {
  return {
    agentId: pick(r, [null, "agent-1"]),
    routeId: pick(r, [null, "r-0", "r-1", "r-9", "fallback-x", "r-parl"]),
    slug: pick(r, [null, "cursor", "grok", "parliament", "nope"]),
    conversationId: pick(r, [null, "c1", "c2"]),
    title: pick(r, ["Short", "כותרת ארוכה ".repeat(8), ""]),
    status: pick(r, ["idle", "debating", "error"]),
    extra: pick(r, [undefined, { last_error: "boom" }]),
    idempotencyKey: pick(r, [null, "idem-1"]),
    metadata: pick(r, [
      undefined,
      {},
      { input_mode: "voice", delivery_mode: "text" },
    ]),
    speaker: pick(r, [undefined, null, "carmen"]),
    eventType: pick(r, [undefined, "progress"]),
    provider: pick(r, ["cursor", "grok", "codex", "claude"]),
    session: r() < 0.5 ? sessionRow(r) : {},
    sessionStatus: pick(r, [undefined, "completed", "failed", "cancelled"]),
    hint: pick(r, [null, "", "c1", "  c3  "]),
    runId: pick(r, [undefined, null, "run-1"]),
    logStatus: pick(r, [undefined, "error"]),
    logError: pick(r, [undefined, null, "bad"]),
  };
}

/** Scenario number `seed`, the same on every run. */
export function scenario(seed: number): Scenario {
  const r = prng(seed + 11);
  const fn = pick(r, FNS);
  const rows = storeRows(r);
  const fail = storeFailures(r);
  const options = {
    ...args(r),
    conflict: r() < 0.25,
    throwKey:
      r() < 0.1
        ? pick(r, ["GET user_roles", "POST agent_action_log", "GET ai_agents"])
        : null,
  };
  return {
    fn,
    provider: String(options.provider),
    options,
    ctx: {},
    env: {},
    rows,
    answers: {},
    fail,
  };
}
