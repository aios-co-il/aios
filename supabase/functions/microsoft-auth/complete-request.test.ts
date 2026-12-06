import { assert, assertEquals } from "jsr:@std/assert";
import { isCompleteRefusal, readCompleteRequest } from "./complete-request.ts";
import { signState } from "./oauth-state.ts";

const owner = "11111111-1111-4111-8111-111111111111";

const other = "33333333-3333-4333-8333-333333333333";

const tenantId = "22222222-2222-4222-8222-222222222222";

const codeVerifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";

async function body(userId: string) {
  const state = await signState("secret", {
    userId,
    tenantId,
    origin: "https://aios.co.il",
  });
  return { code: "code", state, codeVerifier };
}

Deno.test("complete accepts the user who started the connect", async () => {
  const request = await readCompleteRequest("secret", await body(owner), owner);
  assert(!isCompleteRefusal(request));
  assertEquals(request.state.userId, owner);
  assertEquals(request.state.tenantId, tenantId);
});

Deno.test(
  "complete refuses a consent link that another user started",
  async () => {
    const request = await readCompleteRequest(
      "secret",
      await body(other),
      owner,
    );
    assertEquals(request, {
      status: 403,
      error: "This connect was started by another user",
    });
  },
);

Deno.test("complete refuses a missing PKCE verifier", async () => {
  const { code, state } = await body(owner);
  const request = await readCompleteRequest("secret", { code, state }, owner);
  assert(isCompleteRefusal(request));
  assertEquals(request.status, 400);
});

Deno.test("complete refuses a forged state", async () => {
  const request = await readCompleteRequest("other", await body(owner), owner);
  assert(isCompleteRefusal(request));
  assertEquals(request.status, 400);
});
