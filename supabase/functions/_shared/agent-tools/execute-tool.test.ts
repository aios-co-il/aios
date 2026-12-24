import { assertEquals } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { fakeSupabaseHttp } from "../testing/fake-supabase-http.ts";
import { executeAgentTool } from "./execute-tool.ts";
import { stubAgentToolSupabase } from "./execute-tool.test-fixture.ts";
import type { AgentToolRow } from "./read-agent-tool.ts";
import { loadEnabledAgentToolsFromQuery } from "./load-enabled-tools.ts";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const CONN_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CONN_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const RUN = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const AGENT = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const SUPABASE_URL = "https://agent-tools.test";
const SERVICE_KEY = "service-key";

const runCtx = {
  id: RUN,
  tenant_id: TENANT_A,
  agent_id: AGENT,
};

function tool(overrides: Partial<AgentToolRow>): AgentToolRow {
  return {
    id: "tool-1",
    tenant_id: TENANT_A,
    name: "demo",
    display_name: "Demo",
    description: null,
    input_schema: { type: "object", properties: {} },
    handler_kind: "edge",
    handler_ref: "carmen-fb-tools",
    requires_approval: false,
    enabled: true,
    ...overrides,
  };
}

const testSanitize = { sanitizeOps: false, sanitizeResources: false };

Deno.test(
  "executeAgentTool rejects a disallowed edge function",
  { ...testSanitize },
  async () => {
    const http = fakeSupabaseHttp({
      supabaseUrl: SUPABASE_URL,
      other: () => new Response("should not run", { status: 500 }),
    });
    const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
      global: { fetch: http.fetch },
    });
    const result = await executeAgentTool(
      supabase,
      tool({ handler_ref: "copy-edge-secrets-to-staging" }),
      { x: 1 },
      runCtx,
    );
    assertEquals(result, { ok: false, error: "edge_function_not_allowed" });
    assertEquals(http.calls.length, 0);
  },
);

Deno.test(
  "executeAgentTool rejects a cross-tenant MCP connection",
  { ...testSanitize },
  async () => {
    let mcpCalls = 0;
    const http = fakeSupabaseHttp({
      supabaseUrl: SUPABASE_URL,
      other: (url) => {
        if (url.hostname === "mcp.foreign") {
          mcpCalls++;
        }
        return new Response("{}", { status: 200 });
      },
    });
    const supabase = stubAgentToolSupabase({
      fetchImpl: http.fetch,
      connections: [
        {
          id: CONN_B,
          tenant_id: TENANT_B,
          url: "https://mcp.foreign/rpc",
          oauth_tokens: { bearer: "secret" },
        },
      ],
    });
    const result = await executeAgentTool(
      supabase,
      tool({ handler_kind: "mcp", handler_ref: `${CONN_B}::read` }),
      {},
      runCtx,
      undefined,
      { fetchImpl: http.fetch },
    );
    assertEquals(result, { ok: false, error: "mcp connection missing" });
    assertEquals(mcpCalls, 0);
  },
);

Deno.test(
  "executeAgentTool invokes an allowed edge function",
  { ...testSanitize },
  async () => {
    let invoked = "";
    const supabase = stubAgentToolSupabase({
      fetchImpl: globalThis.fetch,
      onInvoke: (name) => {
        invoked = name;
        return { ok: true, via: "edge" };
      },
    });
    const result = await executeAgentTool(
      supabase,
      tool({ handler_ref: "carmen-fb-tools" }),
      { action: "pause" },
      runCtx,
    );
    assertEquals(result, { ok: true, via: "edge" });
    assertEquals(invoked, "carmen-fb-tools");
  },
);

Deno.test(
  "executeAgentTool uses a same-tenant MCP connection",
  { ...testSanitize },
  async () => {
    const http = fakeSupabaseHttp({
      supabaseUrl: SUPABASE_URL,
      other: (url, body) => {
        if (url.hostname === "mcp.local") {
          const payload = body as { params?: { name?: string } };
          return Response.json({
            result: { ok: true, tool: payload.params?.name, value: 7 },
          });
        }
        return new Response("missing", { status: 404 });
      },
    });
    const supabase = stubAgentToolSupabase({
      fetchImpl: http.fetch,
      connections: [
        {
          id: CONN_A,
          tenant_id: TENANT_A,
          url: "https://mcp.local/rpc",
          oauth_tokens: { bearer: "token-a" },
        },
      ],
    });
    const result = await executeAgentTool(
      supabase,
      tool({ handler_kind: "mcp", handler_ref: `${CONN_A}::sum` }),
      { a: 3 },
      runCtx,
      undefined,
      { fetchImpl: http.fetch },
    );
    assertEquals(result, { ok: true, tool: "sum", value: 7 });
  },
);

Deno.test("loadEnabledAgentToolsFromQuery skips invalid rows", () => {
  const validId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
  const loaded = loadEnabledAgentToolsFromQuery(
    [
      {
        id: validId,
        tenant_id: TENANT_A,
        name: "good",
        display_name: "Good",
        description: null,
        input_schema: { type: "object", properties: {} },
        handler_kind: "edge",
        handler_ref: "carmen-fb-tools",
        requires_approval: false,
        enabled: true,
      },
      {
        id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
        tenant_id: TENANT_A,
        name: "bad",
        display_name: "Bad",
        description: null,
        input_schema: { properties: [] },
        handler_kind: "edge",
        handler_ref: "carmen-fb-tools",
        requires_approval: false,
        enabled: true,
      },
    ],
    { tenantId: TENANT_A },
  );
  assertEquals(loaded.length, 1);
  assertEquals(loaded[0]?.id, validId);
});
