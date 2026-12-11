// ahrefs-webhook writes with the service role and trusts tenant_id/client_id
// from the body, so only the service role may call it: the public anon key or
// a user JWT gets 401 before any database call.
import { assertEquals } from "jsr:@std/assert@1";
import { ANON_KEY, fakeJwt } from "../_shared/auth/jwt-test-fixtures.ts";

type Handler = (req: Request) => Promise<Response>;
let handler: Handler | undefined;
const realServe = Deno.serve;
// deno-lint-ignore no-explicit-any
(Deno as any).serve = (h: Handler) => {
  handler = h;
};
const SERVICE_KEY = "service-role-key-for-test";
Deno.env.set("SUPABASE_URL", "http://sb.test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", SERVICE_KEY);
await import("./index.ts");
// deno-lint-ignore no-explicit-any
(Deno as any).serve = realServe;

/** Posts a report with this Authorization and counts the database calls. */
async function post(authorization?: string) {
  const calls: Array<string> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = ((input: string | URL | Request) => {
    calls.push(String(input instanceof Request ? input.url : input));
    return Promise.resolve(
      new Response("[]", {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
  }) as typeof fetch;
  try {
    const headers: Record<string, string> = {
      "content-type": "application/json",
    };
    if (authorization) {
      headers.authorization = authorization;
    }
    const res = await handler!(
      new Request("http://local/ahrefs-webhook", {
        method: "POST",
        headers,
        body: JSON.stringify({
          tenant_id: "11111111-1111-4111-8111-111111111111",
          client_id: "22222222-2222-4222-8222-222222222222",
          domain: "victim.example",
        }),
      }),
    );
    return { status: res.status, body: await res.json(), calls };
  } finally {
    globalThis.fetch = realFetch;
  }
}

Deno.test(
  "ahrefs-webhook: no Authorization gets 401 and no database call",
  async () => {
    const r = await post();
    assertEquals(
      [r.status, r.body, r.calls.length],
      [
        401,
        {
          error: "Unauthorized",
        },
        0,
      ],
    );
  },
);

Deno.test("ahrefs-webhook: the public anon key gets 401", async () => {
  const r = await post(`Bearer ${ANON_KEY}`);
  assertEquals([r.status, r.calls.length], [401, 0]);
});

Deno.test("ahrefs-webhook: a signed-in user's JWT gets 401", async () => {
  const r = await post(
    `Bearer ${fakeJwt({ role: "authenticated", sub: "u1" })}`,
  );
  assertEquals([r.status, r.calls.length], [401, 0]);
});

Deno.test("ahrefs-webhook: the service key reaches the database", async () => {
  const r = await post(`Bearer ${SERVICE_KEY}`);
  assertEquals(r.status === 401, false);
  assertEquals(r.calls.length > 0, true);
});
