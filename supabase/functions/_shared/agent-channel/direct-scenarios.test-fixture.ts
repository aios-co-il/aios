// Seeded scenarios for direct.characterization.test.ts: which launcher runs,
// with which brain env, process env, stored rows and API answers.

import type { Answer, Scenario } from "./direct-network.test-fixture.ts";
import {
  brainEnv,
  failures,
  pick,
  processEnv,
  prng,
  type Rand,
  storedRows,
} from "./direct-worlds.test-fixture.ts";
import {
  CLAUDE,
  CONTENT,
  CURSOR,
  FNS,
  GROK,
  WORKSPACE,
} from "./direct-answers.test-fixture.ts";

function answers(r: Rand, list: Array<Answer>): Array<Answer> {
  return [pick(r, list), pick(r, list), pick(r, list)];
}

/** Scenario number `seed`, the same on every run. */
export function scenario(seed: number): Scenario {
  const r = prng(seed + 1);
  const [fn, providers] = pick(r, FNS);
  const brain = brainEnv(r);
  const env = processEnv(r);
  const rows = storedRows(r);
  const fail = failures(r);
  return {
    fn,
    provider: pick(r, providers),
    extraPrompt: r() < 0.3 ? "Seat prompt: argue the case." : undefined,
    parliament:
      r() < 0.3 ? { runId: "pr-1", round: 1 + Math.floor(r() * 3) } : undefined,
    options:
      r() < 0.4
        ? {
            sessionMetadata: { via: "test" },
            allowCreate: r() < 0.5,
            autoCreatePR: r() < 0.5,
            callbackIntent: pick(r, ["default", "meeting_summary"]),
          }
        : undefined,
    ctx: {
      tenantId: "t1",
      conversationId: "c1",
      route: { id: "route-1" },
      agentId: "agent-1",
      userId: r() < 0.5 ? "u1" : null,
      content: pick(r, CONTENT),
      history:
        r() < 0.5
          ? []
          : [
              { role: "user", content: "earlier" },
              { role: "assistant", content: "ok" },
            ],
      attachments:
        r() < 0.3
          ? [{ url: "https://f.test/a.png", name: "a.png", type: "image/png" }]
          : undefined,
      screenContext: r() < 0.3 ? { path: "/clients/1" } : undefined,
      idempotencyKey: "idem-1",
      env: brain,
    },
    env,
    rows,
    answers: {
      "cursor-runs": answers(r, CURSOR),
      "cursor-POST": answers(r, CURSOR),
      claude: answers(r, CLAUDE),
      workspace: answers(r, WORKSPACE),
      grok: answers(r, GROK),
    },
    fail,
  };
}
