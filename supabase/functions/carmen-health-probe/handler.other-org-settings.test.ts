import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { SYSTEM_AI_TENANT_ID } from "../_shared/openai/resolve-key.ts";
import {
  fakeSupabaseHttp,
  type HttpCall,
} from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

const SUPABASE_URL = "http://sb.test";

/** An org's active llm integration row. */
function llmRow(
  tenantId: string,
  updatedAt: string,
  settings: Record<string, unknown>,
) {
  return {
    tenant_id: tenantId,
    integration_type: "llm",
    is_active: true,
    updated_at: updatedAt,
    settings,
  };
}

/** Another org's row, newest and first in the table: what an unscoped read would pick. */
function otherOrg(settings: Record<string, unknown>) {
  return llmRow("other-org", "2026-12-24T07:59:00Z", settings);
}

const AIOS_ROW = llmRow(SYSTEM_AI_TENANT_ID, "2026-12-01T00:00:00Z", {
  google_api_key: "aios-google",
  anthropic_api_key: "aios-anthropic",
  monthly_budget_usd: 10,
});

const OPENAI_ONLY_FIRST = [
  otherOrg({ openai_api_key: "other-openai" }),
  AIOS_ROW,
];

/** One probe run over these llm rows, with $9 of AI use this month. */
async function probeWith(llmRows: Array<ReturnType<typeof llmRow>>) {
  const world = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: {
      tenant_integrations: llmRows,
      ai_usage_log: [{ cost_usd: 9, created_at: new Date().toISOString() }],
    },
    other: () => new Response("{}"),
  });
  const res = await withRuntime(
    {
      env: {
        SUPABASE_URL,
        SUPABASE_SERVICE_ROLE_KEY: "svc-key",
        OPENAI_API_KEY: "sk",
        RECALL_API_KEY: null,
      },
      fetch: world.fetch,
    },
    async () => {
      const handler = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );
      return await handler(
        new Request("http://fn.test/", {
          method: "POST",
          headers: { Authorization: "Bearer svc-key" },
        }),
      );
    },
  );
  await res.body?.cancel();
  assertEquals(res.status, 200);
  return {
    services: posted(world.calls, "service_health_checks").map(
      (row) => row.service,
    ),
    budgetAlerts: posted(world.calls, "integration_alerts_log")
      .map((row) => String(row.alert_type))
      .filter((type) => type.startsWith("budget_")),
  };
}

/** Every row inserted into a table. */
function posted(calls: Array<HttpCall>, table: string) {
  return calls
    .filter(
      ({ method, url }) =>
        method === "POST" && url.pathname === `/rest/v1/${table}`,
    )
    .flatMap(({ body }) => body as Array<Record<string, unknown>>);
}

describe("carmen-health-probe with another org's newer llm integration", () => {
  it("still checks Gemini and Claude on AIOS's own keys", async () => {
    const run = await probeWith(OPENAI_ONLY_FIRST);
    assertEquals(run.services.includes("google_quota"), true);
    assertEquals(run.services.includes("anthropic_quota"), true);
  });

  it("still warns on AIOS's own monthly budget", async () => {
    const run = await probeWith(OPENAI_ONLY_FIRST);
    assertEquals(run.budgetAlerts, ["budget_80"]);
  });

  it("never uses the other org's keys or budget when AIOS has none", async () => {
    const run = await probeWith([
      otherOrg({
        google_api_key: "other-google",
        anthropic_api_key: "other-anthropic",
        monthly_budget_usd: 1,
      }),
    ]);
    assertEquals(run.services.includes("google_quota"), false);
    assertEquals(run.services.includes("anthropic_quota"), false);
    assertEquals(run.budgetAlerts, []);
  });
});
