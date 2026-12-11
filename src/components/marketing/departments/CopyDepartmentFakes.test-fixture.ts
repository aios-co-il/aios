import { fixture } from "./CopyDepartment.test-fixture";

/** A fake supabase client module that records every call. */
export function fakeSupabaseModule() {
  /** Rows that pass the eq/neq filters on columns the fixture rows have. */
  function matching(
    rows: Array<Record<string, unknown>>,
    chain: Array<[string, Array<unknown>]>,
  ) {
    return rows.filter((row) =>
      chain.every(([method, [column, value]]) => {
        if (typeof column !== "string" || !(column in row)) {
          return true;
        }
        if (method === "eq") {
          return row[column] === value;
        }
        return method === "neq" ? row[column] !== value : true;
      }),
    );
  }
  /** Saves an update on the row it targets, so later reads see it. */
  function applyUpdate(
    rows: Array<Record<string, unknown>>,
    chain: Array<[string, Array<unknown>]>,
  ) {
    const update = chain.find(([method]) => method === "update");
    const target = chain.find(
      ([method, args]) => method === "eq" && args[0] === "id",
    );
    const row = rows.find((candidate) => candidate.id === target?.[1][1]);
    if (update && row) {
      Object.assign(row, update[1][0]);
    }
  }
  /** A query that records each call and resolves to the table's fixture rows. */
  function from(table: string) {
    const chain: Array<unknown> = [];
    fixture.calls.push({ table, chain });
    const rows = fixture.tables[table] ?? [];
    const query: Record<string, unknown> = {};
    for (const method of [
      "select",
      "eq",
      "order",
      "limit",
      "in",
      "neq",
      "or",
      "is",
      "not",
      "insert",
      "update",
      "delete",
    ]) {
      query[method] = (...args: Array<unknown>) => {
        chain.push([method, args]);
        return query;
      };
    }
    query.single = () => {
      chain.push(["single", []]);
      return Promise.resolve({ data: { id: "created-a", title: "חדש" } });
    };
    query.maybeSingle = () => {
      chain.push(["maybeSingle", []]);
      return Promise.resolve({ data: rows[0] ?? null, error: null });
    };
    query.then = (resolve: (value: unknown) => unknown) => {
      applyUpdate(rows, chain as Array<[string, Array<unknown>]>);
      return Promise.resolve({
        data: matching(rows, chain as Array<[string, Array<unknown>]>),
        error: null,
      }).then(resolve);
    };
    return query;
  }
  /** Fake run-ai-agent: concepts for a concepts command, copy otherwise. */
  async function invoke(
    name: string,
    options: { body: Record<string, unknown> },
  ) {
    fixture.calls.push({ invoke: name, body: options.body });
    if (fixture.hang.on) {
      return new Promise<never>(() => undefined);
    }
    const command = String(options.body.command_text);
    const output = command.includes("קונספטים ויזואליים")
      ? "---CONCEPTS---\n### 1 | אור\nרעיון: אור בחורף\nויזואל: חלון\nהוק: קרן אור"
      : "---COPY---\nוריאציה 1 — אור\nכותרת: אור חדש\nגוף: גוף\nCTA: עכשיו";
    return { data: { output, conversation_id: "conv-a" }, error: null };
  }
  return { supabase: { from, functions: { invoke } } };
}

/** A fake sonner module that records every toast. */
export function fakeSonnerModule() {
  /** Records a toast as "kind: text". */
  function record(kind: string) {
    return (text: string) => {
      fixture.toasts.push(`${kind}: ${text}`);
    };
  }
  return {
    toast: Object.assign(record("toast"), {
      success: record("success"),
      error: record("error"),
      message: record("message"),
    }),
  };
}
