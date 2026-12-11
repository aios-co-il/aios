import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";

import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import { snapshotAnswer, tables } from "./cron.test-fixture.ts";
import expected from "./cron.test-fixture.json" with { type: "json" };

const SUPABASE_URL = "https://this-project.supabase.co";

type Run = {
  body?: unknown;
  method?: string;
  failing?: Record<string, string>;
};

/** Status, answer and every request of one call. */
async function runCron(run: Run) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: structuredClone(tables),
    failing: run.failing,
  });
  const calls: Array<{ method: string; url: string; body: unknown }> = [];

  /** The fake network: the two functions it calls, then Supabase. */
  async function network(
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const text = await request.clone().text();
    const body = text ? JSON.parse(text) : null;
    calls.push({
      method: request.method,
      url: `${url.hostname}${url.pathname}${url.search}`,
      body,
    });
    if (url.pathname === "/functions/v1/fetch-ahrefs-snapshot") {
      return snapshotAnswer(body);
    }
    if (url.pathname === "/functions/v1/cron-sync-ahrefs") {
      return Response.json({ ok: true });
    }
    return await http.fetch(request);
  }

  const res = await withRuntime(
    {
      env: { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: "service-key" },
      fetch: network,
    },
    async () => {
      const handle = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );
      const method = run.method ?? "POST";
      return await handle(
        new Request(SUPABASE_URL, {
          method,
          body:
            method === "POST"
              ? typeof run.body === "string"
                ? run.body
                : JSON.stringify(run.body ?? {})
              : undefined,
        }),
      );
    },
  );
  const text = await res.text();
  return {
    status: res.status,
    cors: res.headers.get("access-control-allow-origin"),
    body: text ? JSON.parse(text) : null,
    calls,
  };
}

Deno.test({
  name: "cron-sync-ahrefs sends the same requests and writes",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const time = new FakeTime(new Date("2026-06-15T10:00:00Z"));
    try {
      const result = {
        options: await runCron({ method: "OPTIONS" }),
        dryRun: await runCron({ body: { dry_run: true } }),
        dryRunLater: await runCron({
          body: { dry_run: true, batch_offset: 4 },
        }),
        first: await runCron({ body: "" }),
        second: await runCron({ body: { batch_offset: 4 } }),
        third: await runCron({ body: { batch_offset: "8" } }),
        fourth: await runCron({ body: { batch_offset: 8 } }),
        forced: await runCron({ body: { force: true, batch_offset: 8 } }),
        tablesFail: await runCron({ failing: { crm_tables: "boom" } }),
        reportsFail: await runCron({
          body: { dry_run: true },
          failing: { ahrefs_reports: "x", clients: "y" },
        }),
      };

      if (Deno.env.get("UPDATE_FIXTURE")) {
        await Deno.writeTextFile(
          new URL("./cron.test-fixture.json", import.meta.url),
          JSON.stringify(result, null, 2) + "\n",
        );
      }

      assertEquals(result, expected);
    } finally {
      time.restore();
    }
  },
});
