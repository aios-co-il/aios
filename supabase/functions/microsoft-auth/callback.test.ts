import { assert, assertEquals } from "jsr:@std/assert";
import { handleCallback } from "./callback.ts";
import { signOAuthState } from "../_shared/google-oauth/oauth-state.ts";
import { microsoftStateKey } from "./graph-oauth.ts";

const userId = "11111111-1111-4111-8111-111111111111";

const tenantId = "22222222-2222-4222-8222-222222222222";

Deno.env.set("MICROSOFT_CLIENT_ID", "client");
Deno.env.set("MICROSOFT_CLIENT_SECRET", "secret");
Deno.env.set("SUPABASE_URL", "https://project.supabase.co");
Deno.env.delete("APP_URL");

async function callback(params: Record<string, string>) {
  const url = new URL(
    "https://project.supabase.co/functions/v1/microsoft-auth",
  );
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return await (await handleCallback(url)).text();
}

Deno.test(
  "callback hands the code to the app origin in the state",
  async () => {
    const state = await signOAuthState(
      {
        userId,
        tenantId,
        origin: "https://staging.aios.co.il",
        addNew: false,
      },
      microsoftStateKey("secret"),
    );
    const page = await callback({ code: "the-code", state });
    assert(page.includes('"type":"microsoft_connect_code"'));
    assert(page.includes('"code":"the-code"'));
    assert(page.includes(', "https://staging.aios.co.il")'));
    assert(!page.includes('"*"'));
  },
);

Deno.test("callback with a forged state hands over no code", async () => {
  const state = await signOAuthState(
    {
      userId,
      tenantId,
      origin: "https://evil.example",
      addNew: false,
    },
    microsoftStateKey("other"),
  );
  const page = await callback({ code: "the-code", state });
  assert(!page.includes("the-code"));
  assert(page.includes('"error":"invalid_state"'));
  assert(page.includes(', "https://aios.co.il")'));
});

Deno.test("callback names the admin-consent case", async () => {
  const state = await signOAuthState(
    { userId, tenantId, origin: null, addNew: false },
    microsoftStateKey("secret"),
  );
  const page = await callback({
    state,
    error: "access_denied",
    error_description: "AADSTS65001: admin approval required",
  });
  assertEquals(page.includes('"error":"admin_consent_required"'), true);
});

Deno.test(
  "callback with a forged state reports to an allowed claimed origin",
  async () => {
    const state = await signOAuthState(
      {
        userId,
        tenantId,
        origin: "https://staging.aios.co.il",
        addNew: false,
      },
      microsoftStateKey("other"),
    );
    const page = await callback({ code: "the-code", state });
    assert(!page.includes("the-code"));
    assert(page.includes(', "https://staging.aios.co.il")'));
  },
);
