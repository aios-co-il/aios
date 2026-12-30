// Characterization of the transcribe-recording handler: seeded requests (see
// handler-scenarios.test-fixture.ts) go through the served handler, and every
// response, network call and log line is hashed into one digest. Calls and
// logs are compared as sorted lists, since parts are transcribed in parallel.
// The digest was taken on the handler before it was split into topic files;
// a refactor that keeps it keeps the behaviour. It was retaken when a single
// file went to Scribe v3 by address first, with the download path as fallback.
// Retaken when the handler began reading whose keys the org runs on (org_ai_keys); nothing else differed.
import { assertEquals } from "jsr:@std/assert@1";
import { stdServedHandler } from "../create-org-for-client/std-served-handler.test-fixture.ts";
import { recordWorld } from "./handler-network.test-fixture.ts";
import { scenario } from "./handler-scenarios.test-fixture.ts";

const DIGEST =
  "87d2c9b04b342e1cc259827acfc8780ec2e13553c4baeb80ba34ceeaa0fddc5e";

type Handler = (req: Request) => Promise<Response>;

let served: Handler | undefined;

async function servedHandler(): Promise<Handler> {
  if (!served) {
    Deno.env.set("SUPABASE_URL", "http://supabase.test");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
    Deno.env.set("SUPABASE_ANON_KEY", "anon-key");
    Deno.env.set("OPENAI_API_KEY", "openai-key");
    served = await stdServedHandler(() => import("./index.ts"));
  }
  return served;
}

/**
 * Storage error text comes from supabase-js (`@2` floats to its latest
 * release), not from this handler: keep only that the download failed.
 */
function stable(text: string): string {
  return text.replace(
    /(Failed to download (?:segment \S+|file from storage)): [^"\\]*/g,
    "$1: <storage error>",
  );
}

function show(a: unknown): string {
  if (a instanceof Error) {
    return a.message;
  }
  return typeof a === "string" ? a : JSON.stringify(a);
}

async function run(handler: Handler, seed: number): Promise<string> {
  const { scribeKey, request, world } = scenario(seed);
  if (scribeKey) {
    Deno.env.set("ELEVENLABS_API_KEY", "scribe-key");
  } else {
    Deno.env.delete("ELEVENLABS_API_KEY");
  }
  const logs: Array<string> = [];
  const methods = ["log", "warn", "error"] as const;
  const saved = methods.map((m) => console[m]);
  methods.forEach((m) => {
    console[m] = (...args: Array<unknown>) => {
      logs.push(`${m} ${args.map(show).join(" ")}`);
    };
  });
  const network = recordWorld(world);
  try {
    const response = await handler(request);
    const body = stable(await response.text());
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 0));
    }
    return JSON.stringify({
      status: response.status,
      headers: [...response.headers].filter(([k]) => k !== "date"),
      body,
      calls: network.calls.map((c) => stable(JSON.stringify(c))).sort(),
      logs: logs.map(stable).sort(),
    });
  } finally {
    network.restore();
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
  name: "transcribe-recording keeps its responses, calls and logs",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const handler = await servedHandler();
    const outputs: Array<string> = [];
    for (let i = 1; i <= 200; i++) {
      outputs.push(await run(handler, i * 104729));
    }
    if (Deno.env.get("DUMP")) {
      Deno.writeTextFileSync(Deno.env.get("DUMP")!, outputs.join("\n"));
    }
    if (Deno.env.get("PRINT_CHARACTERIZATION")) {
      const tally: Record<string, number> = {};
      outputs.forEach((o) => {
        const { status, body } = JSON.parse(o);
        const key = `${status} ${body.slice(0, 60)}`;
        tally[key] = (tally[key] ?? 0) + 1;
      });
      console.log(tally);
      console.log(await sha256(outputs.join("\n")));
    }
    assertEquals(await sha256(outputs.join("\n")), DIGEST);
  },
});
