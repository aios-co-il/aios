import { assertEquals } from "jsr:@std/assert@1";

// Captures the handler index.ts passes to Deno.serve, without serving.
type Handler = (req: Request) => Promise<Response>;
let handler: Handler | undefined;
const realServe = Deno.serve;
// deno-lint-ignore no-explicit-any
(Deno as any).serve = (h: Handler) => {
  handler = h;
};
const SERVICE_KEY = "service-role-key-for-test";
Deno.env.set("SUPABASE_URL", "http://127.0.0.1:1");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", SERVICE_KEY);
await import("./index.ts");
// deno-lint-ignore no-explicit-any
(Deno as any).serve = realServe;

function post(authorization?: string): Promise<Response> {
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (authorization) {
    headers.authorization = authorization;
  }
  return handler!(
    new Request("http://local/auto-sync-new-lead", {
      method: "POST",
      headers,
      body: JSON.stringify({ lead_id: "lead-of-another-tenant" }),
    }),
  );
}

Deno.test("refuses a caller without the service-role key", async () => {
  for (const auth of [undefined, "Bearer anon-or-user-jwt", SERVICE_KEY]) {
    const res = await post(auth);
    assertEquals(res.status, 401);
    await res.body?.cancel();
  }
});

Deno.test("lets the service-role key through to the lead lookup", async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = () =>
    Promise.resolve(
      new Response(JSON.stringify({ message: "not found" }), {
        status: 406,
        headers: { "content-type": "application/json" },
      }),
    );
  try {
    const res = await post(`Bearer ${SERVICE_KEY}`);
    assertEquals(res.status, 404);
    await res.body?.cancel();
  } finally {
    globalThis.fetch = realFetch;
  }
});
