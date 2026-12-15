import { fixture } from "./CreativeDepartment.test-fixture";

const CHAIN_METHODS = [
  "select",
  "eq",
  "order",
  "limit",
  "in",
  "neq",
  "or",
  "is",
  "not",
  "gte",
  "lte",
  "range",
  "insert",
  "update",
  "upsert",
  "delete",
];

/** A fake supabase client module that records every call. */
export function fakeSupabaseModule() {
  /** A query that records each call and resolves to the matching fixture rows. */
  function from(table: string) {
    const chain: Array<[string, Array<unknown>]> = [];
    fixture.calls.push({ table, chain });
    const rows = fixture.tables[table] ?? [];
    const query: Record<string, unknown> = {};
    for (const method of CHAIN_METHODS) {
      query[method] = (...args: Array<unknown>) => {
        chain.push([method, args]);
        return query;
      };
    }
    query.single = () => {
      chain.push(["single", []]);
      return Promise.resolve({ data: { id: "created-a" }, error: null });
    };
    query.maybeSingle = () => {
      chain.push(["maybeSingle", []]);
      return Promise.resolve({
        data: matching(rows, chain)[0] ?? null,
        error: null,
      });
    };
    query.then = (resolve: (value: unknown) => unknown) =>
      Promise.resolve({ data: matching(rows, chain), error: null }).then(
        resolve,
      );
    return query;
  }
  /** A realtime channel that never fires. */
  function channel() {
    const subscription = {
      on: () => subscription,
      subscribe: () => subscription,
    };
    return subscription;
  }
  return {
    supabase: {
      from,
      channel,
      removeChannel: async () => "ok",
      rpc: async (name: string, args: unknown) => {
        fixture.calls.push({ rpc: name, args });
        return { data: null, error: null };
      },
      functions: {
        invoke: async (name: string, options: { body?: unknown }) => {
          fixture.calls.push({ invoke: name, body: options?.body });
          return { data: {}, error: null };
        },
      },
      storage: {
        from: () => ({
          createSignedUrl: async () => ({ data: null, error: null }),
          createSignedUrls: async () => ({ data: [], error: null }),
          getPublicUrl: () => ({ data: { publicUrl: "" } }),
        }),
      },
    },
  };
}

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
      info: record("info"),
      warning: record("warning"),
    }),
  };
}
