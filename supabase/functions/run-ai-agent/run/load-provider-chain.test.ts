import { assertRejects } from "jsr:@std/assert@1";
import { keysDb } from "../../_shared/org-keys/keys-db.test-fixture.ts";
import { withRuntime } from "../../_shared/testing/served-handler.ts";
import type { RunState } from "./state.ts";

const RUNTIME = {
  env: { OPENAI_API_KEY: "aios-openai", GEMINI_API_KEY: "aios-gemini" },
  fetch,
};

// AIOS's OpenAI secret is read when its module loads.
const { loadProviderChain } = await withRuntime(
  RUNTIME,
  () => import("./load-provider-chain.ts"),
);

/** The parts of an app chat turn the chain reads. The org's daily limit is used up. */
function chatTurn(source: "aios" | "org"): RunState {
  const { db } = keysDb({ t1: { source, settings: {} } });
  return {
    input: {},
    supabase: Object.assign(db, {
      rpc: () => Promise.resolve({ data: false, error: null }),
    }),
    agent: { tenant_id: "t1" },
    model: "google/gemini-2.5-flash",
    appChatTurn: true,
  } as unknown as RunState;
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
