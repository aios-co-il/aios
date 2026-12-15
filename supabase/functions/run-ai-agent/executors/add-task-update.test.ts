import { assert, assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { stub } from "jsr:@std/testing@1/mock";
import { executeAddTaskUpdate } from "./add-task-update.ts";
import {
  executorClient,
  MANAGER_SCOPE,
} from "./executor-client.test-fixture.ts";

describe("task update activity attribution", () => {
  const user = "22222222-2222-4222-8222-222222222222";
  for (const userId of [user, null, "system"]) {
    it(`records updates for ${userId ?? "a null user"}`, async () => {
      const actorUserId = userId === user ? user : null;
      const fixture = executorClient([{ id: "task" }, { id: "update" }], 200, {
        ...MANAGER_SCOPE,
        userId,
        actorUserId,
      });
      const send = stub(globalThis, "fetch", () =>
        Promise.resolve(new Response("{}")),
      );

      try {
        const result = await executeAddTaskUpdate(
          { task_id: "task", content: "Progress" },
          fixture.context,
        );

        assertEquals(result, { update_id: "update" });
        assertEquals(
          fixture.calls.map((call) => call.method),
          ["GET", "POST"],
        );
        assertEquals(
          new URL(fixture.calls[0].url).searchParams.get("tenant_id"),
          "in.(t1,shared)",
        );
        assertEquals(fixture.calls[1].body, {
          task_id: "task",
          user_id: actorUserId,
          content: "Progress",
        });
        const body = send.calls[0].args[1]?.body;
        assert(typeof body === "string");
        assertEquals(JSON.parse(body).data.user_id, actorUserId);
      } finally {
        send.restore();
      }
    });
  }
});
