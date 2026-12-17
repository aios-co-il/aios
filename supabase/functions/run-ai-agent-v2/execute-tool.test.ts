import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { assertEquals } from "jsr:@std/assert@1";
import type { Database } from "../_shared/database.types.ts";
import { executeTool } from "./execute-tool.ts";
import type { RunRow, ToolRow } from "./rows.ts";

const run: RunRow = {
  id: "run",
  tenant_id: "tenant",
  agent_id: "agent",
  user_id: null,
  goal: "work",
  context: {},
  status: "running",
  current_step: 0,
  max_steps: 1,
  model: null,
  total_tokens_in: 0,
  total_tokens_out: 0,
  total_cost_usd: 0,
  conversation_id: null,
};
const tool: ToolRow = {
  id: "tool",
  name: "do_work",
  display_name: "work",
  description: null,
  input_schema: null,
  handler_kind: "edge",
  handler_ref: "worker",
  requires_approval: false,
  enabled: true,
};

Deno.test(
  "edge dispatch preserves object args and omits scalar and array property spreading",
  async () => {
    const bodies: Array<unknown> = [];
    const client = createClient<Database>("https://executor.test", "test-key", {
      auth: { persistSession: false },
      global: {
        fetch: async (input, init) => {
          bodies.push(await new Request(input, init).json());
          return Response.json({ ok: true });
        },
      },
    });
    for (const input of ["legacy", ["legacy"], { value: "keep" }]) {
      await executeTool(client, tool, input, run);
    }
    const context = {
      _run_id: "run",
      _tenant_id: "tenant",
      _agent_id: "agent",
    };
    assertEquals(bodies, [context, context, { value: "keep", ...context }]);
  },
);
