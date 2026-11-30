import { RunState } from "./state.ts";
import { initializeRun } from "./initialize-run.ts";
import { resolveRunCaller } from "./resolve-run-caller.ts";
import { CORE_TOOLS } from "./core-tools.ts";
import { corsHeaders } from "../runtime.ts";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import { runAgentRequestSchema } from "../request/body.ts";
import type { RunDependencies } from "./contracts.ts";

/** A service-origin turn after real request parsing and caller resolution, with all I/O intercepted. */
export async function originRun(
  chatId: string,
  commandText: string,
  tryFastLane?: RunDependencies["tryFastLane"],
) {
  const fixture = executorClient([], 200, {}, undefined, () => []);
  const parsed = runAgentRequestSchema.parse({
    agent_id: "agent",
    tenant_id: "t1",
    command_text: commandText,
    user_id: "11111111-1111-4111-8111-111111111111",
    wa_notify: { chat_id: chatId },
  });
  const run = new RunState(
    {
      bodyJson: { ...parsed, command_text: commandText },
      surface: "whatsapp",
      request: { authKind: "service" },
    },
    {
      supabase: fixture.context.supabase,
      executeTool: async () => ({}),
      tryFastLane: tryFastLane ?? (async () => null),
      saveConversationTurn: async () => {},
      corsHeaders,
      CORE_TOOLS,
    },
  );
  await initializeRun(run);
  run.resolvedTenantId = "t1";
  run.resolvedUserId = parsed.user_id ?? "system";
  run.isCarmenAgent = true;
  run.agent = {
    id: "agent",
    tenant_id: "t1",
    name: "Carmen",
    mood: null,
    engine: "google/gemini-3-flash-preview",
  };
  await resolveRunCaller(run);
  return run;
}
