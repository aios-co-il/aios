import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { handleRequestWithDependencies } from "./handle.ts";
import { REQUEST_DEPENDENCIES } from "./dependencies.ts";
import { dependencies, request, USER } from "./handle.test-fixture.ts";
import { executorClient } from "../executors/executor-client.test-fixture.ts";

Deno.test(
  "OPTIONS does not authenticate or read any request/tenant data",
  async () => {
    const log: Array<string> = [];
    const response = await handleRequestWithDependencies(
      new Request("https://example.test", { method: "OPTIONS" }),
      dependencies(log),
    );
    assertEquals(response.status, 200);
    assertEquals(response.headers.get("Access-Control-Allow-Origin"), "*");
    assertEquals(log, []);
  },
);

Deno.test(
  "unauthorized requests are rejected before parsing their body",
  async () => {
    const log: Array<string> = [];
    const req = request();
    const response = await handleRequestWithDependencies(
      req,
      dependencies(log, {
        requireAuth: async () => {
          log.push("auth");

          return null;
        },
      }),
    );
    assertEquals(response.status, 401);
    assertEquals(await response.json(), { error: "Unauthorized" });
    assertEquals(req.bodyUsed, false);
    assertEquals(log, ["auth"]);
  },
);

Deno.test(
  "browser direct-tool calls are refused before client or tenant reads",
  async () => {
    const log: Array<string> = [];
    const response = await handleRequestWithDependencies(
      request({ direct_tool: { action: "list" } }),
      dependencies(log),
    );
    assertEquals(response.status, 403);
    assertEquals(await response.json(), {
      error: "direct_tool is service-only",
    });
    assertEquals(log, ["auth"]);
  },
);

Deno.test(
  "tenant denial precedes brain/key reads and sees only the bound caller",
  async () => {
    const log: Array<string> = [];
    const response = await handleRequestWithDependencies(
      request(),
      dependencies(log, {
        runTenantDenied: async (_client, _auth, body) => {
          log.push("tenant");
          assertEquals(body.user_id, USER);
          assertEquals(body.surface, "internal_chat");
          assertEquals(body.lead_data, undefined);
          assertEquals(body.wa_notify, undefined);

          return "not_in_tenant";
        },
      }),
    );
    assertEquals(response.status, 403);
    assertEquals(await response.json(), { error: "not_in_tenant" });
    assertEquals(log, ["auth", "client", "tenant"]);
  },
);

Deno.test(
  "authorized JSON runs preserve origin and defer the internal fallback lookup",
  async () => {
    const log: Array<string> = [];
    let checkedClient: unknown;
    const response = await handleRequestWithDependencies(
      request(),
      dependencies(log, {
        runTenantDenied: async (client) => {
          checkedClient = client;
          log.push("tenant");
          return null;
        },
        handleRunAgent: async (
          supabase,
          body,
          surface,
          emit,
          brain,
          context,
          tail,
        ) => {
          log.push("run");
          assertStrictEquals(supabase, checkedClient);
          assertEquals(body.user_id, USER);
          assertEquals(surface, "internal_chat");
          assertEquals(emit, undefined);
          assertEquals(brain, undefined);
          assertEquals(context, {
            authKind: "user",
            origin: "https://app.example",
          });
          assertEquals(typeof tail, "function");

          return new Response("run");
        },
      }),
    );
    assertEquals(await response.text(), "run");
    assertEquals(log, ["auth", "client", "tenant", "brain", "grant", "run"]);
  },
);

Deno.test(
  "service direct-tool requests preserve their explicit caller and bypass brain routing",
  async () => {
    const log: Array<string> = [];
    const client = executorClient([]).context.supabase;
    const response = await handleRequestWithDependencies(
      request({ direct_tool: { action: "list" } }),
      dependencies(log, {
        requireAuth: async () => {
          log.push("auth");

          return { kind: "service", userId: null };
        },
        createClient: () => {
          log.push("client");
          return client;
        },
        handleDirectTool: async (body, supabase) => {
          assertStrictEquals(supabase, client);
          log.push("direct");
          assertEquals(body.user_id, "forged");

          return new Response("direct");
        },
      }),
    );
    assertEquals(await response.text(), "direct");
    assertEquals(log, ["auth", "client", "direct"]);
  },
);

Deno.test(
  "validated request boundary retains guard order and chat scope",
  async (t) => {
    await t.step(
      "malformed raw IDs reach the tenant guard before parsing",
      async () => {
        const log: Array<string> = [];
        const response = await handleRequestWithDependencies(
          request({ tenant_id: ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"] }),
          dependencies(log, {
            runTenantDenied: REQUEST_DEPENDENCIES.runTenantDenied,
          }),
        );
        assertEquals(response.status, 403);
        assertEquals(await response.json(), {
          error: "Invalid tenant_id or agent_id",
        });
        assertEquals(log, ["auth", "client"]);
      },
    );

    await t.step(
      "service calls retain partial origins and new request fields",
      async () => {
        const response = await handleRequestWithDependencies(
          request({
            wa_notify: { chat_id: "972501234567@c.us" },
            run_id: "run-1",
          }),
          dependencies([], {
            requireAuth: async () => ({ kind: "service", userId: null }),
            handleRunAgent: async (_client, body) => {
              assertEquals(body.wa_notify, null);
              assertEquals(body.wa_chat_scope, {
                chat_id: "972501234567@c.us",
                is_group: null,
              });
              assertEquals(body.run_id, "run-1");
              return new Response("run");
            },
          }),
        );
        assertEquals(await response.text(), "run");
      },
    );

    await t.step(
      "a browser cannot supply a derived WhatsApp scope",
      async () => {
        const response = await handleRequestWithDependencies(
          request({
            wa_chat_scope: { chat_id: "972501234567@c.us", is_group: false },
          }),
          dependencies([], {
            handleRunAgent: async (_client, body) => {
              assertEquals(body.wa_notify, undefined);
              assertEquals(body.wa_chat_scope, undefined);
              return new Response("run");
            },
          }),
        );
        assertEquals(await response.text(), "run");
      },
    );
  },
);
