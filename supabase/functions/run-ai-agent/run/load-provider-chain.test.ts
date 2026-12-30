import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";
import { withRuntime } from "../../_shared/testing/served-handler.ts";
import type { RunState } from "./state.ts";

// AIOS's OpenAI secret is read when its module loads.
const AIOS_ENV = {
  OPENAI_API_KEY: "aios-openai",
  GEMINI_API_KEY: "aios-gemini",
};
const { loadProviderChain } = await withRuntime(
  { env: AIOS_ENV, fetch },
  () => import("./load-provider-chain.ts"),
);
const NOON = new Date("2027-01-20T10:00:00Z");

Deno.test("an org with no provider at all alerts David", async () => {
  const { run, sent } = appChatTurn("org");
  await assertRejects(() => load(run), Error, "לא מוגדר אף מפתח");
  assertEquals(sent.length, 1);
});

Deno.test("an org past its daily chat limit alerts nobody", async () => {
  const { run, sent } = appChatTurn("aios");
  await assertRejects(() => load(run), Error, "מכסת הצ'אט היומית");
  assertEquals(sent, []);
});

async function load(run: RunState) {
  const time = new FakeTime(NOON);
  try {
    await withRuntime({ env: AIOS_ENV, fetch }, () => loadProviderChain(run));
  } finally {
    time.restore();
  }
}

/** An app chat turn of an org with no keys of its own and no chat uses left, recording alerts. */
function appChatTurn(keySource: "org" | "aios") {
  const sent: Array<unknown> = [];
  const db = {
    from: (table: string) =>
      answering(table === "org_ai_keys" ? { key_source: keySource } : null),
    rpc: (name: string, args: unknown) => {
      if (name === "claude_notify_david") {
        sent.push(args);
      }
      return Promise.resolve({ data: false, error: null });
    },
  };
  const run = {
    input: {},
    supabase: db,
    agent: { tenant_id: "org" },
    model: "google/gemini-2.5-flash",
    appChatTurn: true,
  } as unknown as RunState;
  return { run, sent };
}

/** A query whose single row is `row` and whose list is empty; an insert returns its id. */
function answering(row: unknown) {
  const query: Record<string, unknown> = {
    maybeSingle: () => Promise.resolve({ data: row, error: null }),
    single: () => Promise.resolve({ data: { id: "row" }, error: null }),
    then: (done: (answer: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null }).then(done),
  };
  for (const step of ["select", "eq", "gte", "order", "limit", "insert"]) {
    query[step] = () => query;
  }
  return query;
}
