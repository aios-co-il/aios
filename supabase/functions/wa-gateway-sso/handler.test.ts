import { assertEquals } from "jsr:@std/assert@1";
import { handleSso, type SsoDeps } from "./handler.ts";

const USER = "00000000-0000-4000-8000-000000000001";

/** Live-like dependencies, with the given ones replaced. */
function deps(overrides: Partial<SsoDeps> = {}): SsoDeps {
  return {
    caller: () => Promise.resolve({ kind: "user", userId: USER }),
    gatewayUrl: "https://wa.aios.co.il/",
    emailOf: () => Promise.resolve("owner@aios.co.il"),
    mintToken: () => Promise.resolve("hash+/="),
    ...overrides,
  };
}

/** A POST from a signed-in browser. */
function post(): Request {
  return new Request("https://x/wa-gateway-sso", {
    method: "POST",
    headers: { Authorization: "Bearer user-jwt" },
  });
}

Deno.test(
  "wa-gateway-sso returns the gateway sso link for the caller",
  async () => {
    let mintedFor = "";
    const res = await handleSso(
      post(),
      deps({
        mintToken: (email) => {
          mintedFor = email;
          return Promise.resolve("hash+/=");
        },
      }),
    );
    assertEquals(res.status, 200);
    assertEquals(await res.json(), {
      url: "https://wa.aios.co.il/sso?token_hash=hash%2B%2F%3D",
    });
    assertEquals(mintedFor, "owner@aios.co.il");
  },
);

Deno.test(
  "wa-gateway-sso refuses a request without a signed-in user",
  async () => {
    for (const caller of [null, { kind: "service" as const, userId: null }]) {
      let minted = false;
      const res = await handleSso(
        post(),
        deps({
          caller: () => Promise.resolve(caller),
          mintToken: () => {
            minted = true;
            return Promise.resolve("x");
          },
        }),
      );
      assertEquals(res.status, 401);
      assertEquals(minted, false);
    }
  },
);

Deno.test("wa-gateway-sso reports a missing gateway address", async () => {
  const res = await handleSso(post(), deps({ gatewayUrl: "" }));
  assertEquals(res.status, 500);
  assertEquals(await res.json(), { error: "not_configured" });
});

Deno.test("wa-gateway-sso reports an account without email", async () => {
  const res = await handleSso(
    post(),
    deps({ emailOf: () => Promise.resolve(null) }),
  );
  assertEquals(res.status, 400);
});

Deno.test("wa-gateway-sso reports a failed token mint", async () => {
  const res = await handleSso(
    post(),
    deps({ mintToken: () => Promise.resolve(null) }),
  );
  assertEquals(res.status, 502);
  assertEquals(await res.json(), { error: "mint_failed" });
});

Deno.test("wa-gateway-sso only accepts POST", async () => {
  const res = await handleSso(
    new Request("https://x/wa-gateway-sso", { method: "GET" }),
    deps(),
  );
  assertEquals(res.status, 405);
});
