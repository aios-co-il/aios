// Seeded scenarios for parliament.ts characterization: which entry point
// runs, against which stored run, rows, brain env and seat API answers.

import type { Answer, Scenario } from "./direct-network.test-fixture.ts";
import {
  brainEnv,
  pick,
  processEnv,
  prng,
  type Rand,
} from "./direct-worlds.test-fixture.ts";
import { CURSOR, GROK, WORKSPACE } from "./direct-answers.test-fixture.ts";
import {
  parliamentFailures,
  routeConfig,
  runRows,
  sideRows,
} from "./parliament-worlds.test-fixture.ts";

const FNS = [
  "start",
  "start",
  "callback",
  "callback",
  "callback",
  "cancel",
  "continue",
  "synthesize",
  "clarify",
];
const PROVIDERS = ["cursor", "grok", "codex", "chatgpt", "claude"];
const SEAT_CURSOR: Array<Answer> = [
  ...CURSOR,
  { s: 401, b: { error: { message: "unauthorized" } } },
];
const SEAT_GROK: Array<Answer> = [...GROK, { s: 401, b: "denied" }];

/** One answer for every call of a kind: seats launch concurrently, so a
 * per-call answer would depend on which seat asked first. */
function answers(r: Rand, list: Array<Answer>): Array<Answer> {
  return [pick(r, list)];
}

/** Scenario number `seed`, the same on every run. */
export function scenario(seed: number): Scenario {
  const r = prng(seed + 7);
  const fn = pick(r, FNS);
  const brain = brainEnv(r);
  const env = processEnv(r);
  const rows = { ...runRows(r), ...sideRows(r) };
  const fail = parliamentFailures(r);
  const config = routeConfig(r);
  return {
    fn,
    provider: pick(r, PROVIDERS),
    extraPrompt: pick(r, ["- my answer", "", "y".repeat(300)]),
    options: {
      parliamentRunId: r() < 0.6 ? "run-1" : null,
      round: pick(r, [null, 1, 2]),
      // In a rebuilt context the brain env comes from the project env.
      brainAsProject: fn !== "start",
    },
    ctx: {
      tenantId: "t1",
      conversationId: "c1",
      agentId: "agent-1",
      userId: "u1",
      route: { id: "route-1", provider: "parliament", config },
      content: pick(r, ["Should we raise the budget?", "שאלה לצוות"]),
      history: r() < 0.5 ? [] : [{ role: "user", content: "earlier" }],
      idempotencyKey: "idem-1",
      env: brain,
    },
    env,
    rows,
    answers: {
      "cursor-runs": answers(r, CURSOR),
      "cursor-POST": answers(r, SEAT_CURSOR),
      workspace: answers(r, WORKSPACE),
      grok: answers(r, SEAT_GROK),
    },
    fail,
  };
}
