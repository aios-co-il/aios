/** A fake Supabase for GithubAgentPanel.test.tsx: records each query chain. */
export type Call = { table: string; ops: Array<[string, ...Array<unknown>]> };

export const calls: Array<Call> = [];

export const rows: Record<string, unknown> = {};

/** Restores the default rows: no token, one pending and one executed approval. */
export function resetRows() {
  calls.length = 0;
  rows.agent_credentials = null;
  rows.agent_approval_queue = [
    {
      id: "ap1",
      title: "תיקון באג",
      status: "pending",
      action_type: "create_pr",
      description: "לתקן באג",
      created_at: "2026-12-01T10:00:00Z",
    },
    {
      id: "ap2",
      title: "שדרוג תלויות",
      status: "executed",
      action_type: "create_pr",
      description: "שדרוג",
      created_at: "2026-12-01T09:00:00Z",
      execution_result: { pr_url: "https://github.com/o/r/pull/1" },
    },
  ];
  rows.agent_action_log = [
    {
      id: "l1",
      action_type: "read_file",
      status: "success",
      action_details: { message: "קראתי קובץ" },
      created_at: "2026-12-01T08:00:00Z",
    },
  ];
}

/** A chain that records every call and resolves to the table's rows. */
export function chain(table: string) {
  const call: Call = { table, ops: [] };
  calls.push(call);
  const builder: Record<string, unknown> = {};
  for (const verb of [
    "select",
    "eq",
    "order",
    "limit",
    "single",
    "insert",
    "update",
  ]) {
    builder[verb] = (...args: Array<unknown>) => {
      call.ops.push([verb, ...args]);
      return builder;
    };
  }
  builder.then = (
    resolve: (value: unknown) => unknown,
    reject: (reason: unknown) => unknown,
  ) =>
    Promise.resolve({ data: rows[table] ?? null, error: null }).then(
      resolve,
      reject,
    );
  return builder;
}
