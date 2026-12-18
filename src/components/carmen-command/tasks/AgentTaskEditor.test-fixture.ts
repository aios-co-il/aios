/** A fake Supabase query chain for AgentTaskEditor.test.tsx: records each call. */
export type Call = { table: string; ops: Array<[string, ...Array<unknown>]> };

export const calls: Array<Call> = [];
export const store: { task: Record<string, unknown> | null } = { task: null };

/** Answers a finished query chain the way the fake database would. */
function answer(call: Call) {
  const verbs = call.ops.map((op) => op[0]);
  if (call.table === "ai_agents") {
    return {
      data: [
        { id: "agent-other", name: "סוכן מכירות", engine: null },
        { id: "agent-carmen", name: "כרמן", engine: null },
      ],
      error: null,
    };
  }
  if (verbs.includes("maybeSingle")) {
    return { data: store.task, error: null };
  }
  if (verbs.includes("insert")) {
    return { data: { id: "task-new" }, error: null };
  }
  return { data: null, error: null };
}

/** A chain that records every call and resolves through `answer`. */
export function chain(table: string) {
  const call: Call = { table, ops: [] };
  calls.push(call);
  const builder: Record<string, unknown> = {};
  for (const verb of [
    "select",
    "eq",
    "order",
    "insert",
    "update",
    "delete",
    "single",
    "maybeSingle",
  ]) {
    builder[verb] = (...args: Array<unknown>) => {
      call.ops.push([verb, ...args]);
      return builder;
    };
  }
  builder.then = (
    resolve: (value: unknown) => unknown,
    reject: (reason: unknown) => unknown,
  ) => Promise.resolve(answer(call)).then(resolve, reject);
  return builder;
}
