import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { bindToolRoute } from "../../tool-execution/route.ts";
import { executorClient } from "../executor-client.test-fixture.ts";
import { executeKbLearn } from "./learn.ts";

Deno.test(
  "kb/learn rejects malformed topic before reaching its fallback",
  async () => {
    const fixture = executorClient([[]], 200, {
      isManagerRole: true,
      actorUserId: "actor",
    });
    const route = bindToolRoute(executeKbLearn);
    await assertRejects(
      async () => {
        await route(
          { topic: {}, summary: "Summary" },
          fixture.context,
          async () => undefined,
        );
      },
      Error,
      "topic",
    );
    assertEquals(fixture.calls, []);
  },
);

Deno.test(
  "kb/learn rejects malformed importance before reaching its fallback",
  async () => {
    const fixture = executorClient([[]], 200, {
      isManagerRole: true,
      actorUserId: "actor",
    });
    const route = bindToolRoute(executeKbLearn);
    await assertRejects(
      async () => {
        await route(
          { topic: "Topic", summary: "Summary", importance: {} },
          fixture.context,
          async () => undefined,
        );
      },
      Error,
      "importance",
    );
    assertEquals(fixture.calls, []);
  },
);
