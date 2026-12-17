import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { fakeSupabaseHttp } from "./fake-supabase-http.ts";

Deno.test(
  "REST fixture OR preserves tenant/global alternatives and conjunctive filters",
  async () => {
    const origin = "https://filters.test";
    const http = fakeSupabaseHttp({
      supabaseUrl: origin,
      tables: {
        tools: [
          { id: "own", tenant_id: "mine", enabled: true },
          { id: "global", tenant_id: null, enabled: true },
          { id: "foreign", tenant_id: "other", enabled: true },
          { id: "disabled", tenant_id: "mine", enabled: false },
        ],
      },
    });
    const url = new URL(`${origin}/rest/v1/tools`);
    url.searchParams.set("or", "(tenant_id.eq.mine,tenant_id.is.null)");
    url.searchParams.set("enabled", "eq.true");
    const response = await http.fetch(url);
    assertEquals(await response.json(), [
      { id: "own", tenant_id: "mine", enabled: true },
      { id: "global", tenant_id: null, enabled: true },
    ]);
    url.searchParams.set(
      "or",
      "(tenant_id.eq.mine,tenant_id.unsupported.other)",
    );
    await assertRejects(() => http.fetch(url), Error, "unsupported filter");
  },
);
