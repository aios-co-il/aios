import { assertStrictEquals } from "jsr:@std/assert@1";
import {
  REQUEST_DEPENDENCIES,
  type RequestDependencies,
} from "./dependencies.ts";
import { executorClient } from "../executors/executor-client.test-fixture.ts";

export const USER = "22222222-2222-4222-8222-222222222222";

/** Makes dependencies observable without opening a network connection. */
export function dependencies(
  log: Array<string>,
  overrides: Partial<RequestDependencies> = {},
): RequestDependencies {
  const fixture = executorClient([]);

  return {
    ...REQUEST_DEPENDENCIES,
    requireAuth: async () => {
      log.push("auth");

      return { kind: "user", userId: USER };
    },
    createClient: () => {
      log.push("client");

      return fixture.context.supabase;
    },
    runTenantDenied: async (client) => {
      assertStrictEquals(client, fixture.context.supabase);
      log.push("tenant");

      return null;
    },
    resolvePickAwareEngine: async (client) => {
      assertStrictEquals(client, fixture.context.supabase);
      log.push("brain");

      return { kind: "internal" };
    },
    internalBrainDenied: async (client) => {
      assertStrictEquals(client, fixture.context.supabase);
      log.push("grant");

      return null;
    },
    openRouterTail: async () => {
      log.push("tail");

      return [];
    },
    handleDirectTool: async () => {
      log.push("direct");

      return new Response("direct");
    },
    handleRunAgent: async () => {
      log.push("run");

      return new Response("run");
    },
    createAgentStream: () => {
      log.push("stream");

      return new Response("stream");
    },
    ...overrides,
  };
}

/** A browser request carrying intentionally forged service-only identity fields. */
export function request(extra: Record<string, unknown> = {}) {
  return new Request("https://example.supabase.co/functions/v1/run-ai-agent", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin: "https://app.example",
    },
    body: JSON.stringify({
      tenant_id: "tenant",
      user_id: "forged",
      command_text: "hello",
      surface: "whatsapp",
      lead_data: { phone: "forged" },
      wa_notify: { chat_id: "forged" },
      ...extra,
    }),
  });
}
