export const APPROVAL_TENANT = "tenant-a";
export const APPROVAL_ID = "approval-1";
export const APPROVAL_USER = "user-1";

export type ApprovalQueueRow = {
  id: string;
  tenant_id: string;
  status: string;
  action_type: string;
  proposed_changes?: Record<string, unknown>;
};

export function approvalQueueClient(
  row: ApprovalQueueRow | null,
  opts: {
    updateReturns?: Array<ApprovalQueueRow>;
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
            r.id === APPROVAL_ID &&
            r.tenant_id === APPROVAL_TENANT &&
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
              ([, col, val]) => col === "id" && val === APPROVAL_ID,
            );
            const tenantOk = state.filters.some(
              ([, col, val]) => col === "tenant_id" && val === APPROVAL_TENANT,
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
