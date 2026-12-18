import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { stub } from "jsr:@std/testing@1/mock";
import { executeManageTaskCollaborators } from "./manage-task-collaborators.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

describe("task collaborator activity attribution", () => {
  const user = "22222222-2222-4222-8222-222222222222";
  for (const userId of [user, null, "system"]) {
    it(`uses a nullable actor for ${userId ?? "a null user"}`, async () => {
      const actorUserId = userId === user ? user : null;
      const fixture = executorClient(
        [{ tenant_id: "t1" }, { id: "campaigner" }, { id: "collaborator" }],
        200,
        { userId, actorUserId },
      );
      const send = stub(globalThis, "fetch", () =>
        Promise.resolve(new Response("{}")),
      );

      try {
        await executeManageTaskCollaborators(
          { task_id: "task", campaigner_id: "campaigner", action: "add" },
          fixture.context,
        );

        assertEquals(fixture.calls[2].body, {
          task_id: "task",
          campaigner_id: "campaigner",
          tenant_id: "t1",
        });
        const body = send.calls[0].args[1]?.body;
        assert(typeof body === "string");
        assertEquals(JSON.parse(body).data, {
          task_id: "task",
          notify_campaigner_id: "campaigner",
          user_id: actorUserId,
        });
      } finally {
        send.restore();
      }
    });
  }

  it("rejects a campaigner_id from another tenant before inserting", async () => {
    const fixture = executorClient([{ tenant_id: "t1" }, null], 200);

    await assertRejects(
      () =>
        executeManageTaskCollaborators(
          {
            task_id: "task",
            campaigner_id: "other-tenant-campaigner",
            action: "add",
          },
          fixture.context,
        ),
      Error,
      "Campaigner not found in accessible tenants",
    );

    assertEquals(
      fixture.calls.map((call) => [call.method, new URL(call.url).pathname]),
      [
        ["GET", "/rest/v1/tasks"],
        ["GET", "/rest/v1/campaigners"],
      ],
    );
    assertEquals(
      new URL(fixture.calls[1].url).searchParams.get("tenant_id"),
      "in.(t1)",
    );
  });
});
