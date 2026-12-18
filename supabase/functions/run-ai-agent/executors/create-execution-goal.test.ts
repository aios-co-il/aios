import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { bindToolRoute } from "../tool-execution/route.ts";
import { executeCreateDevTask } from "./create-dev-task.ts";
import {
  executeCreateExecutionGoal,
  successCriterionArgs,
} from "./create-execution-goal.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

Deno.test(
  "success criteria preserve fields and default a null required flag",
  () => {
    assertEquals(
      successCriterionArgs([
        { description: "done", required: null, verification_config: { a: 1 } },
        { description: "optional", required: false },
      ]),
      [
        { description: "done", required: true, verification_config: { a: 1 } },
        { description: "optional", required: false },
      ],
    );
    assertEquals(successCriterionArgs(undefined), undefined);
  },
);

Deno.test("a malformed completion check prevents goal creation", async () => {
  const fixture = executorClient(() => []);
  const route = bindToolRoute(executeCreateExecutionGoal);

  await assertRejects(
    async () => {
      await route(
        {
          title: "Launch",
          success_criteria: [{ description: "done" }, { description: 3 }],
        },
        fixture.context,
        async () => undefined,
      );
    },
    Error,
    "description",
  );

  assertEquals(fixture.calls, []);
});

Deno.test(
  "a non-string task title is rejected before database calls",
  async () => {
    const fixture = executorClient(() => []);
    const route = bindToolRoute(executeCreateDevTask);

    await assertRejects(
      async () => {
        await route({ title: 123 }, fixture.context, async () => undefined);
      },
      Error,
      "title",
    );

    assertEquals(fixture.calls, []);
  },
);
