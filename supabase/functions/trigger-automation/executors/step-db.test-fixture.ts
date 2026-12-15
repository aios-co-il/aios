/** Answers per table (or `rpc:<name>`); a query resolves to its table's answer. */
export type StepWorld = Record<string, unknown>;

/** A query-builder stand-in that records each table it read or wrote, in order. */
export function fakeStepDb(world: StepWorld, reads: Array<string>) {
  /** Records the read and resolves to the table's answer. */
  function answer(table: string) {
    reads.push(table);
    return Promise.resolve(world[table] ?? { data: null, error: null });
  }
  /** A builder whose every call returns itself until it is awaited. */
  function query(table: string) {
    const builder: Record<string, unknown> = {};
    for (const op of [
      "select",
      "insert",
      "upsert",
      "update",
      "eq",
      "in",
      "or",
      "ilike",
      "order",
      "limit",
      "neq",
    ]) {
      builder[op] = () => builder;
    }
    builder.single = () => answer(table);
    builder.maybeSingle = () => answer(table);
    builder.then = (ok: (v: unknown) => unknown) => answer(table).then(ok);
    return builder;
  }
  return { from: query, rpc: (name: string) => answer(`rpc:${name}`) };
}

/** Runs `fn` with fetch answering `reply`; returns its result and the posts. */
export async function withFetch<T>(
  reply: unknown,
  fn: () => Promise<T>,
): Promise<{ result: T; posts: Array<{ url: string; body: any }> }> {
  const posts: Array<{ url: string; body: any }> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = ((url: string, init: RequestInit) => {
    posts.push({ url, body: JSON.parse(String(init.body)) });
    return Promise.resolve(new Response(JSON.stringify(reply)));
  }) as typeof fetch;
  try {
    return { result: await fn(), posts };
  } finally {
    globalThis.fetch = realFetch;
  }
}
