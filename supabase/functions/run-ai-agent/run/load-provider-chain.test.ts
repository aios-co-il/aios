import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";
import { keysDb } from "../../_shared/org-keys/keys-db.test-fixture.ts";
import { withRuntime } from "../../_shared/testing/served-handler.ts";
import type { RunState } from "./state.ts";

const RUNTIME = {
  env: { OPENAI_API_KEY: "aios-openai", GEMINI_API_KEY: "aios-gemini" },
  fetch,
};
const NOON = new Date("2027-01-20T10:00:00Z");

// AIOS's OpenAI secret is read when its module loads.
const { loadProviderChain } = await withRuntime(
  RUNTIME,
  () => import("./load-provider-chain.ts"),
);

/**
 * The parts of an app chat turn the chain reads. The org's daily limit is used up.
 * `alerts` collects what David is sent.
 */
function chatTurn(
  source: "aios" | "org",
  alerts: Array<unknown> = [],
): RunState {
  const { db: keys } = keysDb({ t1: { source, settings: {} } });
  const db = {
    from: (table: string) =>
      table === "integration_alerts_log" ? emptyLog() : keys.from(table),
  };
  return {
    input: {},
    supabase: Object.assign(db, {
      rpc: (name: string, args: unknown) => {
        if (name === "claude_notify_david") {
          alerts.push(args);
        }
        return Promise.resolve({ data: false, error: null });
      },
    }),
    agent: { tenant_id: "t1" },
    model: "google/gemini-2.5-flash",
    appChatTurn: true,
  } as unknown as RunState;
}

/** An alert log with nothing in it, whose insert returns an id. */
function emptyLog() {
  const query: Record<string, unknown> = {
    single: () => Promise.resolve({ data: { id: "row" }, error: null }),
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
    then: (done: (rows: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null }).then(done),
  };
  for (const step of ["select", "eq", "gte", "order", "limit", "insert"]) {
    query[step] = () => query;
  }
  return query;
}

Deno.test("an org with no key is told that no connection is active", () =>
  withRuntime(RUNTIME, async () => {
    await assertRejects(
      () => loadProviderChain(chatTurn("org")),
      Error,
      "אין שום חיבור פעיל",
    );
  }),
);

Deno.test("an org past its daily limit is told about the limit", () =>
  withRuntime(RUNTIME, async () => {
    await assertRejects(
      () => loadProviderChain(chatTurn("aios")),
      Error,
      "מכסת הצ'אט היומית",
    );
  }),
);

Deno.test(
  "David is alerted about a missing connection, not about the limit",
  async () => {
    const time = new FakeTime(NOON);
    try {
      await withRuntime(RUNTIME, async () => {
        for (const [source, expected] of [
          ["org", 1],
          ["aios", 0],
        ] as const) {
          const alerts: Array<unknown> = [];
          await assertRejects(() =>
            loadProviderChain(chatTurn(source, alerts)),
          );
          assertEquals(alerts.length, expected);
        }
      });
    } finally {
      time.restore();
    }
  },
);
