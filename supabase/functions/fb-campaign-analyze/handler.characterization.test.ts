// Characterization of fb-campaign-analyze: seeded worlds go through the
// served handler, and the digest of every response, network call and log
// line is pinned on the code as it was before the split.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { analyzeWorld } from "./characterization-world.test-fixture.ts";
import { worldFetch } from "./characterization-network.test-fixture.ts";

const COUNT = Number(Deno.env.get("CHAR_COUNT") ?? 2000);
const DIGEST =
  "31c46c6b1508ed9f5219944f1269c4a4ffbe45d180cb16e16e5aadb91ef7fb8d";

type Handler = (req: Request) => Promise<Response>;
/** Stands in until index.ts calls Deno.serve. */
function notServed(): Promise<Response> {
  return Promise.reject(new Error("not served"));
}
let handler: Handler = notServed;
const denoServe = Deno as unknown as { serve: unknown };
const realServe = denoServe.serve;
denoServe.serve = (h: Handler) => {
  handler = h;
  return {};
};
Deno.env.set("SUPABASE_URL", "https://db.example.supabase.co");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
await import("./index.ts");
denoServe.serve = realServe;

/** Console output as plain text, errors reduced to their message. */
function plain(args: Array<unknown>): string {
  return args
    .map((a) => (a instanceof Error ? `Error: ${a.message}` : String(a)))
    .join(" ");
}

/** One seed: request, response, calls and logs as one line. */
async function runSeed(seed: number): Promise<string> {
  const world = analyzeWorld(seed);
  const calls: Array<string> = [];
  const logs: Array<string> = [];
  const realFetch = globalThis.fetch;
  const realError = console.error;
  globalThis.fetch = worldFetch(world, calls);
  console.error = (...args: Array<unknown>) => logs.push(plain(args));
  try {
    const res = await handler(
      new Request("https://fn.example/fb-campaign-analyze", {
        method: world.method,
        headers: { Authorization: "Bearer service-key" },
        body: world.method === "POST" ? world.body : undefined,
      }),
    );
    const text = await res.text();
    return JSON.stringify({ seed, status: res.status, text, calls, logs });
  } finally {
    globalThis.fetch = realFetch;
    console.error = realError;
  }
}

Deno.test("fb-campaign-analyze answers seeded worlds as before", async () => {
  const lines: Array<string> = [];
  for (let seed = 1; seed <= COUNT; seed++) {
    lines.push(await runSeed(seed));
  }
  const dump = Deno.env.get("CHAR_DUMP");
  if (dump) {
    Deno.writeTextFileSync(dump, lines.join("\n"));
  }
  const bytes = new TextEncoder().encode(lines.join("\n"));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  const hex = [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  assertEquals(hex, DIGEST);
});
