// Characterization of make-api: 6,000 seeded requests (see
// request-scenarios.test-fixture.ts) go through std's served handler, and
// every response, Supabase/Make.com call and log line is hashed into one
// digest. The digest was taken on the single-file index.ts before it was
// split into topic files; a refactor that keeps it keeps the behaviour.
import { assertEquals } from "jsr:@std/assert@1";

import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { stdServedHandler } from "../create-org-for-client/std-served-handler.test-fixture.ts";
import { scenario } from "./request-scenarios.test-fixture.ts";

const DIGEST =
  "82b73de2d8ca9573786a65cef73be33164b4b4f59a63a9b156e515bbaa68bd19";

type Handler = (req: Request) => Promise<Response>;

/** One seed's response, calls and logs as a JSON line. */
async function run(handler: Handler, seed: number): Promise<string> {
  const { request, routes } = scenario(seed);
  const logs: Array<string> = [];
  const methods = ["log", "warn", "error"] as const;
  const saved = methods.map((m) => console[m]);
  for (const m of methods) {
    console[m] = (...args: Array<unknown>) => {
      const text = args.map((a) =>
        a instanceof Error ? `${a.name}: ${a.message}` : JSON.stringify(a),
      );
      logs.push(`${m} ${text.join(" ")}`);
    };
  }
  const network = recordNetwork(routes);
  try {
    const response = await handler(request);
    const body = await response.text();
    const headers = [...response.headers];
    return JSON.stringify({
      status: response.status,
      headers,
      body,
      calls: network.calls,
      logs,
    });
  } finally {
    network.restore();
    methods.forEach((m, i) => (console[m] = saved[i]));
  }
}

/** Hex SHA-256 of the text. */
async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test("make-api keeps its responses, calls and logs", async () => {
  Deno.env.set("SUPABASE_URL", "http://supabase.test");
  Deno.env.set("SUPABASE_ANON_KEY", "anon-key");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  Deno.env.delete("PUBLIC_API_URL");
  const handler = await stdServedHandler(() => import("./index.ts"));

  const outputs: Array<string> = [];
  for (let i = 1; i <= 6000; i++) {
    outputs.push(await run(handler, i * 104729));
  }

  if (Deno.env.get("PRINT_CHARACTERIZATION")) {
    const tally: Record<string, number> = {};
    for (const o of outputs) {
      const { status, body } = JSON.parse(o);
      const key = `${status} ${body.slice(0, 60)}`;
      tally[key] = (tally[key] ?? 0) + 1;
    }
    console.log(tally);
  }
  assertEquals(await sha256(outputs.join("\n")), DIGEST);
});
