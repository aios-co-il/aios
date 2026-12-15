import { assertEquals } from "jsr:@std/assert@1";
import { runCarmenAI } from "./carmen.ts";
import { serviceClient } from "./supabase-clients.ts";

Deno.test("a WhatsApp turn runs Carmen in the database's region", async () => {
  const originalFetch = globalThis.fetch;
  const oldUrl = Deno.env.get("SUPABASE_URL");
  const oldKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  Deno.env.set("SUPABASE_URL", "https://carmen.invalid");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-only");
  const regions: Array<string | null> = [];
  globalThis.fetch = (_url, init) => {
    regions.push(new Headers(init?.headers).get("x-region"));
    return Promise.resolve(Response.json({ output: "שלום" }));
  };
  try {
    const tenant = "11111111-1111-4111-8111-111111111111";
    await runCarmenAI(serviceClient(), "agent-1", tenant, "hello", []);
    // On the old code the header was missing, so the agent ran near the US gateway.
    assertEquals(regions, ["eu-central-1"]);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv("SUPABASE_URL", oldUrl);
    restoreEnv("SUPABASE_SERVICE_ROLE_KEY", oldKey);
  }
});

/** Puts an environment variable back as the test found it. */
function restoreEnv(name: string, value: string | undefined): void {
  if (value === undefined) {
    Deno.env.delete(name);
  } else {
    Deno.env.set(name, value);
  }
}
