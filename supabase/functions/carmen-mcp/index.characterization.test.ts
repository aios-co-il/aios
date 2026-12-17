// Characterization of carmen-mcp: the served handler over 4,000 seeded
// requests and worlds, recording each response (status, headers, body) and
// every outbound request. The digest was taken on index.ts before it was
// split and must not change.
import { assertEquals } from "jsr:@std/assert@1";
import { prng } from "../_shared/agent-channel/direct-worlds.test-fixture.ts";
import { mcpRequest } from "./mcp-request.test-fixture.ts";
import { MCP_KEYS, mcpFetch, mcpWorld } from "./mcp-world.test-fixture.ts";

const RUNS = 4000;
const EXPECTED =
  "88be4ff569f3d872cc3d387ee61f53d923c49c8c925422d4c620b85061491a53";
const BASE_ENV: Record<string, string> = {
  SUPABASE_URL: "http://sb.test",
  SUPABASE_SERVICE_ROLE_KEY: "svc-key",
};
const RESPONSE_HEADERS = [
  "access-control-allow-headers",
  "access-control-allow-methods",
  "access-control-allow-origin",
  "access-control-expose-headers",
  "content-type",
  "mcp-session-id",
];

type Handler = (req: Request) => Response | Promise<Response>;

function setEnv(values: Record<string, string>): void {
  for (const key of [...MCP_KEYS, ...Object.keys(BASE_ENV)]) {
    Deno.env.delete(key);
  }
  for (const [key, value] of Object.entries(values)) {
    Deno.env.set(key, value);
  }
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test({
  name: "carmen-mcp keeps its behaviour",
  sanitizeResources: false,
  sanitizeOps: false,
  fn: async () => {
    const saved = Object.fromEntries(
      [...MCP_KEYS, ...Object.keys(BASE_ENV)].map((k) => [k, Deno.env.get(k)]),
    );
    const log: Array<unknown> = [];
    const realFetch = globalThis.fetch;
    const realServe = Deno.serve;
    const realUuid = crypto.randomUUID;
    const realError = console.error;
    let handler: Handler | null = null;
    setEnv(BASE_ENV);
    Reflect.set(Deno, "serve", (h: Handler) => {
      handler = h;
      return { finished: Promise.resolve(), shutdown: () => Promise.resolve() };
    });
    console.error = (...a: Array<unknown>) =>
      log.push(["error", ...a.map(String)]);
    try {
      await import("./index.ts");
      const serve = handler as Handler | null;
      if (!serve) {
        throw new Error("index.ts did not call Deno.serve");
      }
      const results: Array<string> = [];
      for (let i = 0; i < RUNS; i++) {
        const r = prng(i + 7);
        const world = mcpWorld(r);
        const req = mcpRequest(r);
        setEnv({ ...BASE_ENV, ...world.env });
        let uuid = 0;
        crypto.randomUUID = () =>
          `00000000-0000-4000-8000-${String(++uuid).padStart(12, "0")}` as `${string}-${string}-${string}-${string}-${string}`;
        log.length = 0;
        globalThis.fetch = mcpFetch(world, log);
        let out: unknown;
        try {
          const res = await serve(
            new Request(`http://fn.test${req.path}`, {
              method: req.method,
              headers: req.headers,
              body: req.raw,
            }),
          );
          out = {
            status: res.status,
            headers: RESPONSE_HEADERS.map((h) => res.headers.get(h)),
            body: await res.text(),
          };
        } catch (e) {
          out = { error: e instanceof Error ? e.message : String(e) };
        }
        const calls = log.map((entry) => JSON.stringify(entry)).sort();
        results.push(JSON.stringify({ i, out, calls }));
      }
      const digest = await sha256(results.join("\n"));
      assertEquals(digest, EXPECTED);
    } finally {
      setEnv(
        Object.fromEntries(
          Object.entries(saved).filter(([, v]) => v !== undefined),
        ) as Record<string, string>,
      );
      globalThis.fetch = realFetch;
      Reflect.set(Deno, "serve", realServe);
      crypto.randomUUID = realUuid;
      console.error = realError;
    }
  },
});
