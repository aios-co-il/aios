// Characterization of the webhook-lead-intake handler: 400 seeded requests
// (see handler-scenarios.test-fixture.ts) go through the served handler, and
// every response, database/API call and log line is hashed into one digest.
// The digest was taken on the handler before it was split into topic files
// (re-pinned when a missing secret started logging a warning and 500s stopped
// returning error details);
// a refactor that keeps it keeps the behaviour.
import { assertEquals } from "jsr:@std/assert@1";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { scenario } from "./handler-scenarios.test-fixture.ts";

// Re-pinned for lead pipeline follow-up (#2397): new leads use first active stage.
const DIGEST =
  "14d2d8c6b0dd53cb694f131d91c640a9f1fc59b0de917b746e1c4a44b8cfc1ae";

type Handler = (req: Request) => Promise<Response>;

async function servedHandler(): Promise<Handler> {
  const deno = Deno as unknown as { serve: unknown };
  const realServe = deno.serve;
  let handler: Handler | undefined;
  deno.serve = (h: Handler) => {
    handler = h;
    return {};
  };
  Deno.env.set("SUPABASE_URL", "http://supabase.test");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  await import("./index.ts");
  deno.serve = realServe;
  if (!handler) {
    throw new Error("index.ts did not call Deno.serve");
  }
  return handler;
}

/** The stack names source lines, which a move changes: keep only its presence. */
function stable(body: string): string {
  return body.replace(/"stack":"(?:[^"\\]|\\.)*"/, '"stack":"<stack>"');
}

async function run(handler: Handler, seed: number): Promise<string> {
  const { secret, request, routes } = scenario(seed);
  if (secret) {
    Deno.env.set("WEBHOOK_LEAD_INTAKE_SECRET", secret);
  } else {
    Deno.env.delete("WEBHOOK_LEAD_INTAKE_SECRET");
  }
  const logs: Array<string> = [];
  const methods = ["log", "warn", "error"] as const;
  const saved = methods.map((m) => console[m]);
  methods.forEach((m) => {
    console[m] = (...args: Array<unknown>) => {
      logs.push(
        `${m} ${args.map((a) => (a instanceof Error ? a.message : JSON.stringify(a))).join(" ")}`,
      );
    };
  });
  const realTimeout = globalThis.setTimeout;
  globalThis.setTimeout = ((_: unknown, ms?: number) => {
    logs.push(`timer ${ms}`);
    return 0;
  }) as unknown as typeof setTimeout;
  const network = recordNetwork(routes);
  try {
    const response = await handler(request);
    const body = stable(await response.text());
    for (let i = 0; i < 20; i++) {
      await Promise.resolve();
    }
    return JSON.stringify({
      status: response.status,
      headers: [...response.headers],
      body,
      calls: network.calls,
      logs,
    });
  } finally {
    network.restore();
    globalThis.setTimeout = realTimeout;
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

Deno.test(
  "webhook-lead-intake keeps its responses, calls and logs",
  async () => {
    const handler = await servedHandler();
    const outputs: Array<string> = [];
    for (let i = 1; i <= 400; i++) {
      outputs.push(await run(handler, i * 104729));
    }
    if (Deno.env.get("PRINT_CHARACTERIZATION")) {
      const statuses = outputs.map(
        (o) => `${JSON.parse(o).status} ${JSON.parse(o).body.slice(0, 60)}`,
      );
      const tally: Record<string, number> = {};
      statuses.forEach((s) => (tally[s] = (tally[s] ?? 0) + 1));
      console.log(tally);
    }
    assertEquals(await sha256(outputs.join("\n")), DIGEST);
  },
);
