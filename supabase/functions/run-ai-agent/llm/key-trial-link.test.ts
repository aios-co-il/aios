import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import type { LLMTarget } from "./contracts.ts";
import { KEY_TRIAL_MODEL, withKeyTrial } from "./key-trial-link.ts";

const member = { appChatTurn: true, userId: "user", tenantId: "org" };

function trial(granted: string | null, key: string | null = "aios-key") {
  const claims: Array<Array<unknown>> = [];
  return {
    claims,
    claim: (...args: Array<unknown>) => {
      claims.push(args);
      return Promise.resolve(granted);
    },
    key: () => Promise.resolve(key),
  };
}

const ownKeysEnded = () => Promise.resolve(false);

Deno.test(
  "an org with no usable key chats on the trial, claimed once a turn",
  async () => {
    const chain: Array<LLMTarget> = [];
    const deps = trial("org");
    const extend = withKeyTrial(chain, ownKeysEnded, member, deps);
    assertStrictEquals(await extend(), true);
    assertStrictEquals(await extend(), false);
    assertEquals(
      chain.map((link) => [link.label, link.key, link.keyTrial]),
      [[KEY_TRIAL_MODEL, "aios-key", true]],
    );
    assertEquals(deps.claims, [["user", "chat", "org"]]);
  },
);

Deno.test("the org's own links come first and claim nothing", async () => {
  const deps = trial("org");
  const extend = withKeyTrial([], () => Promise.resolve(true), member, deps);
  assertStrictEquals(await extend(), true);
  assertEquals(deps.claims, []);
});

Deno.test(
  "no running trial, or today's limit used up, adds no link",
  async () => {
    const chain: Array<LLMTarget> = [];
    const extend = withKeyTrial(chain, ownKeysEnded, member, trial(null));
    assertStrictEquals(await extend(), false);
    assertEquals(chain, []);
  },
);

Deno.test(
  "WhatsApp, automations and callers without a user never use the trial",
  async () => {
    for (const caller of [
      { ...member, appChatTurn: false },
      { ...member, userId: null },
    ]) {
      const deps = trial("org");
      const extend = withKeyTrial([], ownKeysEnded, caller, deps);
      assertStrictEquals(await extend(), false);
      assertEquals(deps.claims, []);
    }
  },
);

Deno.test("without an AIOS key no use is claimed", async () => {
  const deps = trial("org", null);
  const extend = withKeyTrial([], ownKeysEnded, member, deps);
  assertStrictEquals(await extend(), false);
  assertEquals(deps.claims, []);
});
