import { assertEquals } from "jsr:@std/assert@1";
import { executeUpdateAgent } from "./update-agent.ts";
import { bindToolRoute } from "../tool-execution/route.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

Deno.test(
  "agent input schema retains quoted false and explicit nullable fields",
  async () => {
    const fixture = executorClient([{ id: "agent", active: false }]);
    const route = bindToolRoute(executeUpdateAgent);

    await route(
      { agent_id: "agent", active: "false", soul: null },
      fixture.context,
      async () => undefined,
    );

    assertEquals(fixture.calls[0].body, { active: false, soul: null });
  },
);
