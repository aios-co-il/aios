// Characterization of goal-execution-center: fixed scenarios through
// handleGoalExecutionCenter with in-memory Supabase HTTP. The digest was
// measured on develop's single-file index.ts before the topic-folder split.
import { assertEquals } from "jsr:@std/assert@1";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  scenarios,
  SERVICE_KEY,
} from "./handler.characterization.test-fixture.ts";

const SUPABASE_URL = "http://sb.test";
const ENV_KEYS = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"] as const;

type Handler = (req: Request) => Promise<Response>;

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function request(s: (typeof scenarios)[number]): Request {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (s.auth) {
    headers.Authorization = `Bearer ${s.auth}`;
  }
  const url = "http://fn.test/functions/v1/goal-execution-center";
  if (s.method === "OPTIONS") {
    return new Request(url, { method: "OPTIONS" });
  }
  return new Request(url, {
    method: "POST",
    headers,
    body: JSON.stringify(s.body ?? {}),
  });
}

async function run(
  handler: Handler,
  s: (typeof scenarios)[number],
): Promise<string> {
  const network = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: {
      goals: [],
      goal_events: [],
      goal_milestones: [],
      goal_blockers: [],
      tasks: [],
      dev_tasks: [],
      agent_approval_queue: [],
    },
  });
  const savedFetch = globalThis.fetch;
  globalThis.fetch = network.fetch;
  try {
    const res = await handler(request(s));
    const body = await res.text();
    return JSON.stringify({
      label: s.label,
      status: res.status,
      body,
      calls: network.calls.map((c) => `${c.method} ${c.url.pathname}`),
    });
  } finally {
    globalThis.fetch = savedFetch;
  }
}

const EXPECTED_DIGEST =
  "d5fd464084bfae4edf9cacd4de9f6c9fba39aadf4cceef9858cfae5f8a7a6b04";

Deno.test({
  name: "goal-execution-center: auth gates and dispatch match pre-split handler",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const savedEnv = Object.fromEntries(
      ENV_KEYS.map((k) => [k, Deno.env.get(k)]),
    );
    Deno.env.set("SUPABASE_URL", SUPABASE_URL);
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", SERVICE_KEY);
    const { handleGoalExecutionCenter } = await import("./handler.ts");
    const lines: Array<string> = [];
    for (const s of scenarios) {
      lines.push(await run(handleGoalExecutionCenter, s));
    }
    const digest = await sha256(lines.join("\n"));
    assertEquals(digest, EXPECTED_DIGEST);
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) {
        Deno.env.delete(k);
      } else {
        Deno.env.set(k, v);
      }
    }
  },
});
