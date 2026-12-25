// Characterization of the trigger-automation handler: seeded requests (see
// handler-scenarios.test-fixture.ts and handler-world.test-fixture.ts) go
// through the served entry point, and every response, network call and log
// line is hashed into one digest. The digest was taken on the single index.ts
// before it was split into topic files; a refactor that keeps it keeps the
// behaviour. Calls of runs that match several automations are hashed as a
// sorted list, since those automations run concurrently.
// Updated once on purpose: a paused delay now also stores reply_guard (null
// unless the step stops on a lead reply), which changes the recorded insert.
// Updated for AIO-708 (#1591): lead lookups by payload lead_id now filter by tenant_id.
// Updated for the entry count: a resumed run's logged response carries `resumed: true`.
// Updated for the follow-up approval: a paused delay now also stores approved_at: null.
import { assertEquals } from "jsr:@std/assert@1";
import { recordNetwork } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { servedHandler } from "../_shared/testing/served-handler.ts";
import { type Scenario, scenario } from "./handler-scenarios.test-fixture.ts";
import { worldRoutes } from "./handler-world.test-fixture.ts";

const SEEDS = 3000;
/** The clock every run reads, so dates in the output don't follow the wall clock. */
const CLOCK = Date.UTC(2026, 11, 12, 10, 30);
// Re-pinned for lead pipeline follow-up (#2397): new leads use first active stage.
const DIGEST =
  "65495d7c380633005da6bb083f4bed8a73853ddc12f48fe36c10b66ca16bb5be";

const ENV: Record<string, string> = {
  SUPABASE_URL: "http://supabase.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  SUPABASE_ANON_KEY: "anon-key",
};

const ISO_TIME = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g;

function show(a: unknown): string {
  if (a instanceof Error) {
    return `${a.name}: ${a.message}`;
  }
  return typeof a === "string" ? a : JSON.stringify(a);
}

function authHeader(s: Scenario): Record<string, string> {
  const token = { service: "service-key", anon: "anon-key", none: "" }[
    s.auth as string
  ];
  if (token === "") {
    return {};
  }
  return { authorization: `Bearer ${token ?? "user-jwt"}` };
}

type Handler = (req: Request) => Promise<Response>;

/** A Date whose clock stands at `at`: `new Date()` and `Date.now()` both read it. */
function frozenDate(Real: DateConstructor, at: number): DateConstructor {
  class FrozenDate extends Real {
    constructor(...args: Array<unknown>) {
      if (args.length === 0) {
        super(at);
      } else {
        super(...(args as [string]));
      }
    }
    static override now(): number {
      return at;
    }
  }
  return FrozenDate as DateConstructor;
}

async function run(handler: Handler, seed: number): Promise<string> {
  const s = scenario(seed);
  const logs: Array<string> = [];
  const methods = ["log", "warn", "error", "info"] as const;
  const saved = methods.map((m) => console[m]);
  methods.forEach((m) => {
    console[m] = (...args: Array<unknown>) => {
      logs.push(`${m} ${args.map(show).join(" ")}`.replace(ISO_TIME, "<time>"));
    };
  });
  const RealDate = Date;
  const realUuid = crypto.randomUUID;
  let uuids = 0;
  globalThis.Date = frozenDate(RealDate, CLOCK);
  crypto.randomUUID = () =>
    `00000000-0000-4000-8000-${String((uuids += 1)).padStart(12, "0")}` as ReturnType<
      typeof crypto.randomUUID
    >;
  const network = recordNetwork(worldRoutes(s));
  try {
    const response = await handler(
      new Request("http://edge.test/trigger-automation", {
        method: s.method,
        headers: { "content-type": "application/json", ...authHeader(s) },
        body: s.method === "POST" ? JSON.stringify(s.body) : null,
      }),
    );
    const body = (await response.text()).replace(ISO_TIME, "<time>");
    const calls = network.calls.map((c) => JSON.stringify(c));
    const concurrent = s.automations.length > 1 && !s.body.automationId;
    return JSON.stringify({
      status: response.status,
      headers: [...response.headers].filter(([k]) => k !== "date"),
      body,
      calls: concurrent ? calls.sort() : calls,
      logs: concurrent ? logs.sort() : logs,
    });
  } finally {
    network.restore();
    globalThis.Date = RealDate;
    crypto.randomUUID = realUuid;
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
  name: "trigger-automation handler keeps its behaviour",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const saved = Object.keys(ENV).map((k) => [k, Deno.env.get(k)] as const);
    Object.entries(ENV).forEach(([k, v]) => Deno.env.set(k, v));
    try {
      const handler = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );
      const runs: Array<string> = [];
      for (let seed = 1; seed <= SEEDS; seed += 1) {
        runs.push(await run(handler, seed));
      }
      const dump = Deno.env.get("CHAR_DUMP");
      if (dump) {
        await Deno.writeTextFile(dump, runs.join("\n"));
      }
      assertEquals(await sha256(runs.join("\n")), DIGEST);
    } finally {
      saved.forEach(([k, v]) =>
        v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v),
      );
    }
  },
});
