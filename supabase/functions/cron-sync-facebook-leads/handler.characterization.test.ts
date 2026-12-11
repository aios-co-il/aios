// Characterization of the cron-sync-facebook-leads handler: seeded runs (see
// sync-scenarios.test-fixture.ts and sync-world.test-fixture.ts) go through the
// served handler, and every response, network call and log line, in order, is
// hashed into one digest. The digest was taken on the handler before it was
// split into topic files; a refactor that keeps it keeps the behaviour.
import { assertEquals } from "jsr:@std/assert@1";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { stdServedHandler } from "../create-org-for-client/std-served-handler.test-fixture.ts";
import { NOW, scenario } from "./sync-scenarios.test-fixture.ts";
import { worldRoutes } from "./sync-world.test-fixture.ts";

const DIGEST =
  "c09fc921dd58f164c9d345e49ce896d1801a3abfff03974c49982e8adf00af9c";

type Handler = (req: Request) => Promise<Response>;

let served: Handler | undefined;

async function servedHandler(): Promise<Handler> {
  if (!served) {
    Deno.env.set("SUPABASE_URL", "http://supabase.test");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
    served = await stdServedHandler(() => import("./index.ts"));
  }
  return served;
}

const ISO_TIME = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g;

function show(a: unknown): string {
  if (a instanceof Error) {
    return `${a.name}: ${a.message}`;
  }
  return typeof a === "string" ? a : JSON.stringify(a);
}

async function run(handler: Handler, seed: number): Promise<string> {
  const s = scenario(seed);
  const logs: Array<string> = [];
  const methods = ["log", "warn", "error"] as const;
  const saved = methods.map((m) => console[m]);
  methods.forEach((m) => {
    console[m] = (...args: Array<unknown>) => {
      logs.push(`${m} ${args.map(show).join(" ")}`);
    };
  });
  const realNow = Date.now;
  Date.now = () => NOW;
  const network = recordNetwork(worldRoutes(s));
  try {
    const response = await handler(
      new Request("http://edge.test/cron-sync-facebook-leads", {
        method: s.method,
        headers: {
          "content-type": "application/json",
          authorization: "Bearer service-key",
        },
        body: s.method === "POST" ? "{}" : null,
      }),
    );
    const body = (await response.text()).replace(ISO_TIME, "<time>");
    return JSON.stringify({
      status: response.status,
      headers: [...response.headers].filter(([k]) => k !== "date"),
      body,
      calls: network.calls,
      logs,
    });
  } finally {
    network.restore();
    Date.now = realNow;
    methods.forEach((m, i) => (console[m] = saved[i]));
  }
}

async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test({
  name: "cron-sync-facebook-leads keeps its responses, calls and logs",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const handler = await servedHandler();
    const outputs: Array<string> = [];
    for (let i = 1; i <= 300; i++) {
      outputs.push(await run(handler, i * 7919));
    }
    if (Deno.env.get("DUMP")) {
      Deno.writeTextFileSync(Deno.env.get("DUMP")!, outputs.join("\n"));
    }
    assertEquals(await sha256(outputs.join("\n")), DIGEST);
  },
});
