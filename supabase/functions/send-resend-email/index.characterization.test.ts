// Characterization of send-resend-email: runs seeded scenarios through the
// served handler and pins a SHA-256 digest of every response, Resend call and
// console line. Digest taken from develop's index.ts before the topic split.
// Re-pin with: SRE_PRINT_DIGEST=1 deno test -A --no-check --node-modules-dir=none \
//   supabase/functions/send-resend-email/index.characterization.test.ts
import { assertEquals } from "jsr:@std/assert@1";

import { runScenario } from "./characterization-run.test-fixture.ts";
import { scenarios } from "./characterization-scenarios.test-fixture.ts";

const COUNT = 400;
const DIGEST =
  "32df7ea2fd8f19018aa2626baa55f4b0e300a6eeba55e5954a47e0078991b216";

Deno.test(
  "send-resend-email keeps its behaviour",
  { sanitizeOps: false, sanitizeResources: false },
  async () => {
    const results: Array<string> = [];
    for (const s of scenarios(COUNT)) {
      const { status, body, provider, console } = await runScenario(s);
      results.push(
        JSON.stringify({
          name: s.name,
          status,
          body,
          provider,
          console,
        }),
      );
    }
    const bytes = new TextEncoder().encode(results.join("\n"));
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    const digest = [...new Uint8Array(hash)]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    if (Deno.env.get("SRE_PRINT_DIGEST") === "1") {
      console.log(`SRE_DIGEST=${digest}`);
      return;
    }
    assertEquals(results.length, COUNT);
    assertEquals(digest, DIGEST);
  },
);
