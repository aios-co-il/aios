import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { handleAnalyze } from "./handler.ts";

Deno.env.set("SUPABASE_URL", "https://db.example.supabase.co");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");

/** An unsigned JWT with this role, as the gateway would have passed it on. */
function jwt(role: string): string {
  return `e30.${btoa(JSON.stringify({ role }))}.sig`;
}

/** The handler's status for this bearer, and how many network calls it made. */
async function analyzeAs(
  bearer: string | null,
): Promise<{ status: number; calls: number }> {
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = () => {
    calls++;
    return Promise.resolve(Response.json([]));
  };
  try {
    const res = await handleAnalyze(
      new Request("https://fn.example/fb-campaign-analyze", {
        method: "POST",
        headers: bearer ? { Authorization: `Bearer ${bearer}` } : {},
        body: JSON.stringify({ tenant_id: "t1", campaign_id: "c1" }),
      }),
    );
    await res.body?.cancel();
    return { status: res.status, calls };
  } finally {
    globalThis.fetch = realFetch;
  }
}

describe("handleAnalyze", () => {
  it("answers services only, before any read", async () => {
    for (const bearer of [jwt("authenticated"), jwt("anon"), null]) {
      assertEquals(await analyzeAs(bearer), { status: 403, calls: 0 });
    }
  });

  it("lets the service role through to the token lookup", async () => {
    const { status, calls } = await analyzeAs("service-key");
    assertEquals(status, 400);
    assertEquals(calls > 0, true);
  });
});
