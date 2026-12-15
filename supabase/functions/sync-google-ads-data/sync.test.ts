import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";

import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import { google } from "./sync-google.test-fixture.ts";
import { SUBMISSIONS, tables } from "./sync-world.test-fixture.ts";
import expected from "./sync.test-fixture.json" with { type: "json" };

const SUPABASE_URL = "https://ads-test.supabase.co";
const SERVICE_KEY = "service-key";

const env = {
  SUPABASE_URL,
  SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
  GOOGLE_CLIENT_ID: "client",
  GOOGLE_CLIENT_SECRET: "secret",
  GOOGLE_ADS_DEVELOPER_TOKEN: "dev-token",
};

type Call = {
  body?: Record<string, unknown>;
  rawBody?: string;
  caller?: "cron" | "user" | "stranger";
  method?: string;
};

let uuids = 0;

/** Every request one sync makes, in order (Google calls with their login customer), and its answer. */
async function sync(opts: Call) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: structuredClone(tables),
    users: { "user-jwt": "user-1" },
    rpc: { google_integration_tokens: () => [] },
  });
  const calls: Array<object> = [];
  /** Records each request, then answers it from Elementor, Google or the fake database. */
  async function fetchAll(
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const text = await request.clone().text();
    let body: unknown = text;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      // An OAuth form post stays text.
    }
    const login = request.headers.get("login-customer-id");
    const auth = request.headers.get("authorization");
    calls.push({
      method: request.method,
      url: `${url.hostname}${url.pathname}${url.search}`,
      body,
      ...(url.hostname.endsWith("googleapis.com") ? { login, auth } : {}),
    });
    if (url.pathname.startsWith("/functions/v1/")) {
      return Response.json(SUBMISSIONS);
    }
    if (!request.url.startsWith(SUPABASE_URL)) {
      return google(url, body, login, auth);
    }
    return await http.fetch(request);
  }
  const caller = opts.caller ?? "cron";
  const headers: Record<string, string> =
    caller === "cron"
      ? { Authorization: `Bearer ${SERVICE_KEY}`, "x-internal-cron": "true" }
      : {
          Authorization: `Bearer ${caller === "user" ? "user-jwt" : "nobody"}`,
        };
  const res = await withRuntime({ env, fetch: fetchAll }, async () => {
    const handle = await servedHandler(new URL("./index.ts", import.meta.url));
    const method = opts.method ?? "POST";
    return await handle(
      new Request(`${SUPABASE_URL}/functions/v1/sync-google-ads-data`, {
        method,
        headers,
        body:
          method === "POST"
            ? (opts.rawBody ?? JSON.stringify(opts.body ?? {}))
            : undefined,
      }),
    );
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, calls };
}

Deno.test({
  name: "sync-google-ads-data sends the same requests and answers",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const time = new FakeTime(new Date("2026-11-25T10:00:00Z"));
    const randomUUID = crypto.randomUUID;
    Reflect.set(crypto, "randomUUID", () => `uuid-${++uuids}`);
    try {
      const result = {
        preflight: await sync({ method: "OPTIONS" }),
        stranger: await sync({
          caller: "stranger",
          body: { table_id: "t-main" },
        }),
        noTable: await sync({}),
        missing: await sync({ body: { table_id: "nope" } }),
        notGoogle: await sync({ body: { table_id: "t-fb" } }),
        make: await sync({ body: { table_id: "t-make" } }),
        noCustomer: await sync({ body: { table_id: "t-nocust" } }),
        notConnected: await sync({ body: { table_id: "t-other" } }),
        badRefresh: await sync({ body: { table_id: "t-badrefresh" } }),
        full: await sync({
          body: { table_id: "t-main", scheduled_synced_through: "2026-11-24" },
        }),
        userWindow: await sync({
          caller: "user",
          body: {
            table_id: "t-main",
            start_date: "2026-11-20",
            end_date: "2026-11-24",
          },
        }),
        badWindow: await sync({
          body: {
            table_id: "t-main",
            start_date: "2026-11-24",
            end_date: "2026-11-20",
          },
        }),
        mccDiscovery: await sync({
          body: { table_id: "t-mcc", update_last_sync: false },
        }),
        managerAccount: await sync({ body: { table_id: "t-mgr" } }),
        unauthorized401: await sync({ body: { table_id: "t-401" } }),
        skipsRejectedConnection: await sync({ body: { table_id: "t-hijack" } }),
        allFail: await sync({ body: { table_id: "t-fail" } }),
        lowerLevelFails: await sync({
          body: { table_id: "t-lower", history_backfill: true },
        }),
        knownManager: await sync({ body: { table_id: "t-known" } }),
        operational: await sync({
          body: { table_id: "t-main", operational_only: true },
        }),
        operationalOff: await sync({
          body: { table_id: "t-off", operational_only: true },
        }),
        brokenBody: await sync({ rawBody: "{" }),
      };

      if (Deno.env.get("UPDATE_FIXTURE")) {
        await Deno.writeTextFile(
          new URL("./sync.test-fixture.json", import.meta.url),
          JSON.stringify(result, null, 2) + "\n",
        );
      }

      assertEquals(result, expected);
    } finally {
      Reflect.set(crypto, "randomUUID", randomUUID);
      time.restore();
    }
  },
});
