import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { stub } from "jsr:@std/testing@1/mock";
import { serviceClient } from "../../_shared/supabase-clients.ts";
import type { RunState } from "./state.ts";

// The key resolver reads its secret when it loads, so the env is set around the import
// and put back after each load: the test files share one process.
const ENV = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "test-key",
  OPENAI_API_KEY: "aios-key",
};
const loadProviderChain = await withEnv(async () => {
  const module = await import("./load-provider-chain.ts");
  return module.loadProviderChain;
});

async function withEnv<T>(work: () => Promise<T>): Promise<T> {
  const before = Object.keys(ENV).map((name) => [name, Deno.env.get(name)]);
  for (const [name, value] of Object.entries(ENV)) {
    Deno.env.set(name, value);
  }
  try {
    return await work();
  } finally {
    for (const [name, value] of before) {
      if (value === undefined) {
        Deno.env.delete(name as string);
      } else {
        Deno.env.set(name as string, value);
      }
    }
  }
}

/** The parts of a run the chain reads, for a member's turn in an org that has no usable key. */
function memberTurn(appChatTurn: boolean): RunState {
  return {
    input: { surface: "internal_chat", request: { authKind: "user" } },
    supabase: serviceClient(),
    agent: { tenant_id: "org" },
    model: "google/gemini-2.5-flash",
    resolvedTenantId: "org",
    callerUserId: "user",
    appChatTurn,
    pictureRequest: { pictures: [], refused: [] },
  } as unknown as RunState;
}

/** Loads the chain with the org's trial granting or refusing, and returns the claims it made. */
async function loadWith(trialOrg: string | null, appChatTurn = true) {
  const claims: Array<unknown> = [];
  const network = stub(globalThis, "fetch", async (input, init) => {
    const request = new Request(input, init);
    const isClaim = request.url.endsWith("/rpc/claim_org_key_trial");
    if (isClaim) {
      claims.push(await request.json());
    }
    return Response.json(isClaim ? trialOrg : null);
  });
  try {
    const chain = await withEnv(() =>
      loadProviderChain(memberTurn(appChatTurn)),
    );
    return { claims, links: chain.llmChain };
  } finally {
    network.restore();
  }
}

Deno.test(
  "an org without a usable key answers its app chat on the trial",
  async () => {
    const { claims, links } = await loadWith("org");
    assertEquals(
      links.map((link) => [link.key, link.keyTrial]),
      [["aios-key", true]],
    );
    assertEquals(claims, [
      { p_user_id: "user", p_tenant_id: "org", p_use: "chat" },
    ]);
  },
);

Deno.test(
  "without a trial, or outside the app chat, the missing key is still an error",
  async () => {
    await assertRejects(() => loadWith(null), Error, "אין שום חיבור פעיל");
    await assertRejects(
      () => loadWith("org", false),
      Error,
      "אין שום חיבור פעיל",
    );
  },
);
