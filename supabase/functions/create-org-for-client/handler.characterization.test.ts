// Characterization of the create-org-for-client handler: 300 seeded requests
// (see handler-scenarios.test-fixture.ts) go through std's served handler,
// and every response, database/API call and log line is hashed into one
// digest. The digest was taken on the single-file handler before it was
// split into topic files; a refactor that keeps it keeps the behaviour.
// Retaken 20.12 when the client read stopped selecting the missing
// clients.contact_email column (owner email now comes from clients.email).
// Retaken 22.12 when organizations could again create sub-organizations and
// copied contacts got their tenant_id.
import { assertEquals } from "jsr:@std/assert@1";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { scenario } from "./handler-scenarios.test-fixture.ts";
import { stdServedHandler } from "./std-served-handler.test-fixture.ts";

const DIGEST =
  "3541c4209c39081c810df4ec9facfdd5f917c15be32792ca6bf9846dedcaf51e";

type Handler = (req: Request) => Promise<Response>;

async function run(handler: Handler, seed: number): Promise<string> {
  const { request, routes } = scenario(seed);
  const logs: Array<string> = [];
  const methods = ["log", "warn", "error"] as const;
  const saved = methods.map((m) => console[m]);
  for (const m of methods) {
    console[m] = (...args: Array<unknown>) => {
      const text = args.map((a) =>
        a instanceof Error ? a.message : JSON.stringify(a),
      );
      logs.push(`${m} ${text.join(" ")}`);
    };
  }
  const realUuid = crypto.randomUUID;
  let uuids = 0;
  crypto.randomUUID = () =>
    `00000000-0000-4000-8000-${String(++uuids).padStart(12, "0")}` as `${string}-${string}-${string}-${string}-${string}`;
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
    crypto.randomUUID = realUuid;
    methods.forEach((m, i) => (console[m] = saved[i]));
  }
}

async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test({
  name: "create-org-for-client keeps its responses, calls and logs",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    Deno.env.set("SUPABASE_URL", "http://supabase.test");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
    const handler = await stdServedHandler(() => import("./index.ts"));
    const outputs: Array<string> = [];
    for (let i = 1; i <= 300; i++) {
      outputs.push(await run(handler, i * 104729));
    }
    if (Deno.env.get("PRINT_CHARACTERIZATION")) {
      const tally: Record<string, number> = {};
      for (const o of outputs) {
        const { status, body } = JSON.parse(o);
        const key = `${status} ${body.slice(0, 70)}`;
        tally[key] = (tally[key] ?? 0) + 1;
      }
      console.log(tally);
    }
    assertEquals(await sha256(outputs.join("\n")), DIGEST);
  },
});
