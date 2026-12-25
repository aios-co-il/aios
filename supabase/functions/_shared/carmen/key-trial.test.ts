import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { claimKeyTrial, type KeyTrialDb } from "./key-trial.ts";

const ORG = "11111111-1111-4111-8111-111111111111";

function db(result: Awaited<ReturnType<KeyTrialDb["rpc"]>>) {
  const asked: Array<unknown> = [];
  return {
    asked,
    rpc: (_name: string, args: unknown) => {
      asked.push(args);
      return Promise.resolve(result);
    },
  };
}

Deno.test("a claim names the user, the use and the asked org", async () => {
  const fake = db({ data: ORG, error: null });
  assertStrictEquals(await claimKeyTrial("user", "call", ORG, fake), ORG);
  assertEquals(fake.asked, [
    { p_user_id: "user", p_tenant_id: ORG, p_use: "call" },
  ]);
});

Deno.test(
  "without an org the claim leaves the active one to the database",
  async () => {
    const fake = db({ data: ORG, error: null });
    await claimKeyTrial("user", "speech", undefined, fake);
    assertEquals(fake.asked, [{ p_user_id: "user", p_use: "speech" }]);
  },
);

Deno.test("an org that isn't an id claims nothing", async () => {
  for (const malformed of [123, "", {}]) {
    const fake = db({ data: ORG, error: null });
    assertStrictEquals(
      await claimKeyTrial("user", "call", malformed, fake),
      null,
    );
    assertEquals(fake.asked, []);
  }
});

Deno.test("no trial and a failed claim both give nothing", async () => {
  const none = db({ data: null, error: null });
  assertStrictEquals(await claimKeyTrial("user", "chat", ORG, none), null);
  const failed = db({ data: ORG, error: { message: "timeout" } });
  assertStrictEquals(await claimKeyTrial("user", "chat", ORG, failed), null);
});
