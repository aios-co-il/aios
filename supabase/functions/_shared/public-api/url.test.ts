import { assertEquals } from "jsr:@std/assert@1";

import { onPublicApi, publicApiUrl, publicFunctionUrl } from "./url.ts";

/** An env reader over a fixed map. */
function envOf(values: Record<string, string>) {
  return { get: (key: string) => values[key] };
}

Deno.test("publicApiUrl", async (t) => {
  await t.step("prefers PUBLIC_API_URL and drops a trailing slash", () => {
    const env = envOf({
      PUBLIC_API_URL: "https://api.aios.co.il/",
      SUPABASE_URL: "https://ref.supabase.co",
    });

    assertEquals(publicApiUrl(env), "https://api.aios.co.il");
  });

  await t.step("falls back to SUPABASE_URL", () => {
    assertEquals(
      publicApiUrl(envOf({ SUPABASE_URL: "https://ref.supabase.co" })),
      "https://ref.supabase.co",
    );
  });

  await t.step("is empty when neither is set", () => {
    assertEquals(publicApiUrl(envOf({})), "");
  });
});

Deno.test("publicFunctionUrl appends the function path", () => {
  const env = envOf({ PUBLIC_API_URL: "https://api.aios.co.il" });

  assertEquals(
    publicFunctionUrl("carmen-mcp/mcp", env),
    "https://api.aios.co.il/functions/v1/carmen-mcp/mcp",
  );
});

Deno.test("onPublicApi", async (t) => {
  const both = envOf({
    SUPABASE_URL: "https://ref.supabase.co",
    PUBLIC_API_URL: "https://api.aios.co.il/",
  });

  await t.step("moves a signed storage link to the custom domain", () => {
    assertEquals(
      onPublicApi(
        "https://ref.supabase.co/storage/v1/object/sign/carmen-media/a.ogg?token=x",
        both,
      ),
      "https://api.aios.co.il/storage/v1/object/sign/carmen-media/a.ogg?token=x",
    );
  });

  await t.step("leaves other hosts and an unset domain alone", () => {
    assertEquals(
      onPublicApi("https://example.com/a", both),
      "https://example.com/a",
    );
    assertEquals(
      onPublicApi(
        "https://ref.supabase.co/storage/v1/x",
        envOf({ SUPABASE_URL: "https://ref.supabase.co" }),
      ),
      "https://ref.supabase.co/storage/v1/x",
    );
  });
});
