// The request of one agent-channel-send characterization scenario.

import {
  pick,
  type Rand,
} from "../_shared/agent-channel/direct-worlds.test-fixture.ts";

const ACTIONS = [
  undefined,
  "send",
  "send",
  "send",
  "list_routes",
  "channel_health",
  "cancel_parliament",
  "parliament_continue",
  "parliament_synthesize",
  "parliament_clarify",
  "persist_assistant",
  "select_route",
  "bogus",
];

/** The JSON body the app sends. */
function body(r: Rand): Record<string, unknown> {
  return {
    action: pick(r, ACTIONS),
    tenant_id: pick(r, ["t1", "t1", "t1", "t1", "t1", "t1", "t2", ""]),
    agent_id: pick(r, [
      undefined,
      undefined,
      undefined,
      undefined,
      "agent-9",
      "agent-x",
    ]),
    conversation_id: pick(r, [undefined, "c1", "c1", "c2"]),
    content: pick(r, ["hi there", "שלום כרמן", "", "  fix the bug  "]),
    question: pick(r, [undefined, "why?"]),
    provider: pick(r, [undefined, "cursor", "grok", "codex", "claude"]),
    brain_slug: pick(r, [
      undefined,
      "cursor",
      "grok",
      "internal",
      "parliament",
      "smart",
      "gemini-flash",
      "nope",
    ]),
    brain_route_id: pick(r, [
      undefined,
      undefined,
      "r-0",
      "r-1",
      "r-parl",
      "r-model",
    ]),
    attachments: pick(r, [
      undefined,
      [],
      [{ name: "a.png", url: "https://f.test/a.png", type: "image", size: 10 }],
      [
        { name: "", url: "ftp://x" },
        "junk",
        { name: "b.pdf", url: "https://f.test/b.pdf", path: "p/b.pdf" },
      ],
      Array.from({ length: 7 }, (_, n) => ({
        name: `i${n}.png`,
        url: `https://f.test/i${n}.png`,
        type: "image",
      })),
    ]),
    input_mode: pick(r, [undefined, "typed", "voice", "realtime_voice"]),
    idempotency_key: pick(r, [undefined, "idem-1", "idem-2"]),
    context_metadata: pick(r, [
      undefined,
      { tab: { url: "https://x.test", title: "X" } },
      "str",
    ]),
    active_skin: pick(r, [undefined, "sales", "nope"]),
    conversation_history: pick(r, [
      undefined,
      [{ role: "user", content: "earlier" }],
    ]),
  };
}

/** Method, Authorization header and raw body of the request. */
export function request(r: Rand): {
  method: string;
  auth: string | null;
  raw: string;
} {
  const method = r() < 0.92 ? "POST" : pick(r, ["OPTIONS", "GET"]);
  const auth =
    r() < 0.9 ? "Bearer user-jwt" : pick(r, ["Bearer svc-key", null]);
  const raw = r() < 0.05 ? "{not json" : JSON.stringify(body(r));
  return { method, auth, raw };
}
