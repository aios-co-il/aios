import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { handleApproval } from "./approval.ts";
import {
  approvalQueueClient,
  APPROVAL_ID,
  APPROVAL_TENANT,
  APPROVAL_USER,
} from "./approval.test-fixture.ts";

Deno.test("approve updates only pending rows and writes audit", async () => {
  const { client, logs } = approvalQueueClient({
    id: APPROVAL_ID,
    tenant_id: APPROVAL_TENANT,
    status: "pending",
    action_type: "permission_change",
  });
  const res = await handleApproval(
    client,
    {
      action: "approve_action",
      tenant_id: APPROVAL_TENANT,
      approval_id: APPROVAL_ID,
    },
    APPROVAL_USER,
    APPROVAL_TENANT,
    null,
    "approved",
  );
  assertEquals(res.status, 200);
  assertEquals((await res.json()).success, true);
  assertEquals(logs.length, 1);
  assertEquals(
    (logs[0] as { action_type: string }).action_type,
    "approve_action",
  );
});

Deno.test(
  "reject on executed row returns 409 without overwriting",
  async () => {
    const { client, logs, getStatus } = approvalQueueClient({
      id: APPROVAL_ID,
      tenant_id: APPROVAL_TENANT,
      status: "executed",
      action_type: "code_fix",
    });
    const res = await handleApproval(
      client,
      {
        action: "reject_action",
        tenant_id: APPROVAL_TENANT,
        approval_id: APPROVAL_ID,
      },
      APPROVAL_USER,
      APPROVAL_TENANT,
      null,
      "rejected",
    );
    assertEquals(res.status, 409);
    assertEquals(getStatus(), "executed");
    assertEquals(logs.length, 0);
  },
);

Deno.test("unknown approval id returns 404", async () => {
  const { client } = approvalQueueClient(null);
  const res = await handleApproval(
    client,
    {
      action: "approve_action",
      tenant_id: APPROVAL_TENANT,
      approval_id: "missing",
    },
    APPROVAL_USER,
    APPROVAL_TENANT,
    null,
    "approved",
  );
  assertEquals(res.status, 404);
});

Deno.test("concurrent approve only applies once", async () => {
  const shared = approvalQueueClient(
    {
      id: APPROVAL_ID,
      tenant_id: APPROVAL_TENANT,
      status: "pending",
      action_type: "permission_change",
    },
    { concurrentLoss: true },
  );
  const req = {
    action: "approve_action" as const,
    tenant_id: APPROVAL_TENANT,
    approval_id: APPROVAL_ID,
  };
  const [first, second] = await Promise.all([
    handleApproval(
      shared.client,
      req,
      APPROVAL_USER,
      APPROVAL_TENANT,
      null,
      "approved",
    ),
    handleApproval(
      shared.client,
      req,
      APPROVAL_USER,
      APPROVAL_TENANT,
      null,
      "approved",
    ),
  ]);
  const statuses = [first.status, second.status].sort();
  assertEquals(statuses, [200, 409]);
});

Deno.test("reject pending writes audit and blocks later approve", async () => {
  const { client, logs, getStatus } = approvalQueueClient({
    id: APPROVAL_ID,
    tenant_id: APPROVAL_TENANT,
    status: "pending",
    action_type: "permission_change",
  });
  const reject = await handleApproval(
    client,
    {
      action: "reject_action",
      tenant_id: APPROVAL_TENANT,
      approval_id: APPROVAL_ID,
    },
    APPROVAL_USER,
    APPROVAL_TENANT,
    null,
    "rejected",
  );
  assertEquals(reject.status, 200);
  assertEquals(getStatus(), "rejected");
  assertEquals(
    (logs[0] as { action_type: string }).action_type,
    "reject_action",
  );

  const approve = await handleApproval(
    client,
    {
      action: "approve_action",
      tenant_id: APPROVAL_TENANT,
      approval_id: APPROVAL_ID,
    },
    APPROVAL_USER,
    APPROVAL_TENANT,
    null,
    "approved",
  );
  assertEquals(approve.status, 409);
  assertEquals(getStatus(), "rejected");
});

Deno.test("audit insert failure reverts the decision and throws", async () => {
  const { client, getStatus, logs } = approvalQueueClient(
    {
      id: APPROVAL_ID,
      tenant_id: APPROVAL_TENANT,
      status: "pending",
      action_type: "permission_change",
    },
    { auditInsertError: { message: "audit denied" } },
  );
  await assertRejects(
    () =>
      handleApproval(
        client,
        {
          action: "approve_action",
          tenant_id: APPROVAL_TENANT,
          approval_id: APPROVAL_ID,
        },
        APPROVAL_USER,
        APPROVAL_TENANT,
        null,
        "approved",
      ),
    Error,
    "agent_action_log insert failed: audit denied",
  );
  assertEquals(getStatus(), "pending");
  assertEquals(logs.length, 0);
});

Deno.test("service-role approve logs actor service in audit", async () => {
  const { client, logs } = approvalQueueClient({
    id: APPROVAL_ID,
    tenant_id: APPROVAL_TENANT,
    status: "pending",
    action_type: "escalate",
  });
  const res = await handleApproval(
    client,
    {
      action: "approve_action",
      tenant_id: APPROVAL_TENANT,
      approval_id: APPROVAL_ID,
    },
    null,
    APPROVAL_TENANT,
    null,
    "approved",
  );
  assertEquals(res.status, 200);
  const details = (logs[0] as { action_details: { actor: string } })
    .action_details;
  assertEquals(details.actor, "service");
});
