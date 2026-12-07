import { assert, assertEquals } from "jsr:@std/assert";
import { isCompleteRefusal } from "../_shared/google-oauth/connect-handoff.ts";
import { readMicrosoftCompleteRequest } from "./complete-request.ts";
import {
  oauthStateKey,
  signOAuthState,
} from "../_shared/google-oauth/oauth-state.ts";
import { microsoftStateKey } from "./graph-oauth.ts";

const owner = "11111111-1111-4111-8111-111111111111";

const other = "33333333-3333-4333-8333-333333333333";

const tenantId = "22222222-2222-4222-8222-222222222222";

const codeVerifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";

async function body(userId: string) {
  const state = await signOAuthState(
    {
      userId,
      tenantId,
      origin: "https://aios.co.il",
      addNew: false,
    },
    microsoftStateKey("secret"),
  );
  return { code: "code", state, codeVerifier };
}

Deno.test("complete accepts the user who started the connect", async () => {
  const request = await readMicrosoftCompleteRequest(
    await body(owner),
    owner,
    microsoftStateKey("secret"),
  );
  assert(!isCompleteRefusal(request));
  assertEquals(request.userId, owner);
  assertEquals(request.tenantId, tenantId);
});

Deno.test(
  "complete refuses a consent link that another user started",
  async () => {
    const request = await readMicrosoftCompleteRequest(
      await body(other),
      owner,
      microsoftStateKey("secret"),
    );
    assert(isCompleteRefusal(request));
    assertEquals(request.status, 403);
  },
);

Deno.test("complete refuses a missing PKCE verifier", async () => {
  const { code, state } = await body(owner);
  const request = await readMicrosoftCompleteRequest(
    { code, state },
    owner,
    microsoftStateKey("secret"),
  );
  assert(isCompleteRefusal(request));
  assertEquals(request.status, 400);
});

Deno.test("complete refuses a forged state", async () => {
  const request = await readMicrosoftCompleteRequest(
    await body(owner),
    owner,
    microsoftStateKey("other"),
  );
  assert(isCompleteRefusal(request));
  assertEquals(request.status, 400);
});

Deno.test("complete refuses a state signed for Google", async () => {
  const state = await signOAuthState(
    { userId: owner, tenantId, origin: null, addNew: false },
    oauthStateKey("secret"),
  );
  const request = await readMicrosoftCompleteRequest(
    { code: "code", state, codeVerifier },
    owner,
    microsoftStateKey("secret"),
  );
  assert(isCompleteRefusal(request));
  assertEquals(request.status, 400);
});
