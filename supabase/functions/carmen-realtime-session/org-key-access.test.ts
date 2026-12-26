import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { mayCallOnOrgKey } from "./org-key-access.ts";

const member = { id: "user", email: "member@example.invalid" };

function claims(granted: string | null) {
  const asked: Array<Array<unknown>> = [];
  return {
    asked,
    claim: (...args: Array<unknown>) => {
      asked.push(args);
      return Promise.resolve(granted);
    },
  };
}

Deno.test(
  "on Production a member calls on the org key only through a key trial",
  async () => {
    const trial = claims("org");
    assertStrictEquals(
      await mayCallOnOrgKey(member, "org", "production", trial.claim),
      true,
    );
    assertEquals(trial.asked, [["user", "call", "org"]]);
    assertStrictEquals(
      await mayCallOnOrgKey(member, "org", "production", claims(null).claim),
      false,
    );
  },
);

Deno.test("a caller already allowed takes nothing from a trial", async () => {
  const trial = claims("org");
  assertStrictEquals(
    await mayCallOnOrgKey(member, "org", "staging", trial.claim),
    true,
  );
  assertEquals(trial.asked, []);
});
