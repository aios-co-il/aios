import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { handleApproval } from "./approval.ts";

const TENANT = "tenant-a";
const APPROVAL = "approval-1";
const USER = "user-1";

type Row = {
  id: string;
  tenant_id: string;
  status: string;
  action_type: string;
  proposed_changes?: Record<string, unknown>;
};

function queueClient(
  row: Row | null,
  opts: {
    updateReturns?: Array<Row>;
    concurrentLoss?: boolean;
    auditInsertError?: { message: string };
  } = {},
) {
  const logs: Array<unknown> = [];
  let status = row?.status ?? "missing";
  const store = row ? [{ ...row }] : [];
  let updateCalls = 0;

  const from = (table: string) => {
    const state: {
      filters: Array<[string, string, unknown]>;
      op: string;
      payload?: Record<string, unknown>;
    } = { filters: [], op: "select" };

    const builder = {
      update(payload: Record<string, unknown>) {
        state.op = "update";
        state.payload = payload;
        return builder;
      },
      select() {
        return builder;
      },
      insert(payload: Record<string, unknown>) {
        state.op = "insert";
        state.payload = payload;
        return builder;
      },
      eq(column: string, value: unknown) {
        state.filters.push(["eq", column, value]);
        return builder;
      },
      in(column: string, values: Array<unknown>) {
        state.filters.push(["in", column, values]);
        return builder;
      },
      maybeSingle() {
        const match = store.find(
          (r) =>
            r.id === APPROVAL &&
            r.tenant_id === TENANT &&
            state.filters.every(([op, col, val]) =>
              op === "eq" ? (r as Record<string, unknown>)[col] === val : true,
            ),
        );
        if (!match) {
          return Promise.resolve({ data: null, error: null });
        }
        return Promise.resolve({
          data: { id: match.id, status: match.status },
          error: null,
        });
      },
      single() {
        return builder.maybeSingle();
      },
      then(
        resolve: (v: { data: unknown; error: null }) => void,
        reject?: (e: unknown) => void,
      ) {
        try {
          if (table === "agent_approval_queue" && state.op === "update") {
            updateCalls += 1;
            if (state.payload?.status === "pending" && store[0]) {
              store[0].status = "pending";
              status = "pending";
              resolve({ data: [], error: null });
              return;
            }
            const pending = state.filters.some(
              ([, col, val]) => col === "status" && val === "pending",
            );
            const idOk = state.filters.some(
              ([, col, val]) => col === "id" && val === APPROVAL,
            );
            const tenantOk = state.filters.some(
              ([, col, val]) => col === "tenant_id" && val === TENANT,
            );
            if (pending && idOk && tenantOk && store[0]?.status === "pending") {
              if (opts.concurrentLoss && updateCalls > 1) {
                resolve({ data: [], error: null });
                return;
              }
              store[0] = {
                ...store[0],
                status: String(state.payload?.status),
              };
              status = store[0].status;
              const out = opts.updateReturns?.[updateCalls - 1] ?? store[0];
              resolve({ data: [out], error: null });
              return;
            }
            resolve({ data: [], error: null });
            return;
          }
          if (table === "agent_action_log" && state.op === "insert") {
            if (opts.auditInsertError) {
              resolve({ data: null, error: opts.auditInsertError });
              return;
            }
            logs.push(state.payload);
            resolve({ data: null, error: null });
            return;
          }
          resolve({ data: null, error: null });
        } catch (e) {
          reject?.(e);
        }
      },
    };
    return builder;
  };

  return { client: { from }, logs, getStatus: () => status, updateCalls };
}

Deno.test("approve updates only pending rows and writes audit", async () => {
  const { client, logs } = queueClient({
    id: APPROVAL,
    tenant_id: TENANT,
    status: "pending",
    action_type: "permission_change",
  });
  const res = await handleApproval(
    client,
    { action: "approve_action", tenant_id: TENANT, approval_id: APPROVAL },
    USER,
    TENANT,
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
    const { client, logs, getStatus } = queueClient({
      id: APPROVAL,
      tenant_id: TENANT,
      status: "executed",
      action_type: "code_fix",
    });
    const res = await handleApproval(
      client,
      { action: "reject_action", tenant_id: TENANT, approval_id: APPROVAL },
      USER,
      TENANT,
      null,
      "rejected",
    );
    assertEquals(res.status, 409);
    assertEquals(getStatus(), "executed");
    assertEquals(logs.length, 0);
  },
);

Deno.test("unknown approval id returns 404", async () => {
  const { client } = queueClient(null);
  const res = await handleApproval(
    client,
    { action: "approve_action", tenant_id: TENANT, approval_id: "missing" },
    USER,
    TENANT,
    null,
    "approved",
  );
  assertEquals(res.status, 404);
});

Deno.test("concurrent approve only applies once", async () => {
  const shared = queueClient(
    {
      id: APPROVAL,
      tenant_id: TENANT,
      status: "pending",
      action_type: "permission_change",
    },
    { concurrentLoss: true },
  );
  const req = {
    action: "approve_action" as const,
    tenant_id: TENANT,
    approval_id: APPROVAL,
  };
  const [first, second] = await Promise.all([
    handleApproval(shared.client, req, USER, TENANT, null, "approved"),
    handleApproval(shared.client, req, USER, TENANT, null, "approved"),
  ]);
  const statuses = [first.status, second.status].sort();
  assertEquals(statuses, [200, 409]);
});

Deno.test("reject pending writes audit and blocks later approve", async () => {
  const { client, logs, getStatus } = queueClient({
    id: APPROVAL,
    tenant_id: TENANT,
    status: "pending",
    action_type: "permission_change",
  });
  const reject = await handleApproval(
    client,
    { action: "reject_action", tenant_id: TENANT, approval_id: APPROVAL },
    USER,
    TENANT,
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
    { action: "approve_action", tenant_id: TENANT, approval_id: APPROVAL },
    USER,
    TENANT,
    null,
    "approved",
  );
  assertEquals(approve.status, 409);
  assertEquals(getStatus(), "rejected");
});

Deno.test("audit insert failure reverts the decision and throws", async () => {
  const { client, getStatus, logs } = queueClient(
    {
      id: APPROVAL,
      tenant_id: TENANT,
      status: "pending",
      action_type: "permission_change",
    },
    { auditInsertError: { message: "audit denied" } },
  );
  await assertRejects(
    () =>
      handleApproval(
        client,
        { action: "approve_action", tenant_id: TENANT, approval_id: APPROVAL },
        USER,
        TENANT,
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
  const { client, logs } = queueClient({
    id: APPROVAL,
    tenant_id: TENANT,
    status: "pending",
    action_type: "escalate",
  });
  const res = await handleApproval(
    client,
    { action: "approve_action", tenant_id: TENANT, approval_id: APPROVAL },
    null,
    TENANT,
    null,
    "approved",
  );
  assertEquals(res.status, 200);
  const details = (logs[0] as { action_details: { actor: string } })
    .action_details;
  assertEquals(details.actor, "service");
});
