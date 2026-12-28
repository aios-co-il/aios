import { assertEquals } from "jsr:@std/assert@1";

// auth.ts reads the addresses when it loads.
Deno.env.set("SUPABASE_URL", "https://ref.supabase.co");
Deno.env.set("PUBLIC_API_URL", "https://api.example.test");
const { AUTH_CHALLENGE, protectedResourceMetadata } = await import("./auth.ts");
Deno.env.delete("PUBLIC_API_URL");
Deno.env.delete("SUPABASE_URL");

Deno.test(
  "OAuth discovery names the connector URL people type, on the custom domain",
  () => {
    assertEquals(
      protectedResourceMetadata().resource,
      "https://api.example.test/functions/v1/claude-byo-mcp/mcp",
    );
    assertEquals(
      AUTH_CHALLENGE,
      'Bearer resource_metadata="https://api.example.test/functions/v1/claude-byo-mcp/.well-known/oauth-protected-resource"',
    );
  },
);

Deno.test(
  "the OAuth server stays on SUPABASE_URL, the issuer Auth reports",
  () => {
    assertEquals(protectedResourceMetadata().authorization_servers, [
      "https://ref.supabase.co/auth/v1",
    ]);
  },
);
