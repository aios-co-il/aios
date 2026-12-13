/**
 * Characterization kit for workshop tool tests: a seeded generator, a Supabase stand-in that
 * logs every call with its arguments, and a sha256 digest of what a run did.
 */

/** Small seeded generator, so every run builds the same scenarios. */
export function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

/** sha256 of a value's JSON. */
export async function digestOf(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/**
 * A Supabase stand-in that logs every query with its arguments. Reads answer `read(table)`;
 * writes answer an id, and about one in five of the first six fails (picked from `random`).
 */
export function recordingDb(
  random: () => number,
  read: (table: string) => unknown,
) {
  const log: Array<unknown> = [];
  let writes = 0;
  const failWrites = new Set([0, 1, 2, 3, 4, 5].filter(() => random() < 0.2));
  function from(table: string) {
    const steps: Array<unknown> = [];
    let op = "select";
    function answer() {
      log.push({ table, op, steps });
      if (op === "select") {
        return { data: read(table), error: null };
      }
      const index = writes++;
      return failWrites.has(index)
        ? { data: null, error: { message: `write ${index} failed` } }
        : { data: { id: `${table}-${index}` }, error: null };
    }
    const builder: Record<string, unknown> = {};
    for (const name of ["select", "eq", "in", "order", "match", "limit"]) {
      builder[name] = (...args: Array<unknown>) => {
        steps.push([name, ...args]);
        return builder;
      };
    }
    for (const name of ["insert", "update", "upsert", "delete"]) {
      builder[name] = (...args: Array<unknown>) => {
        op = name;
        steps.push([name, ...args]);
        return builder;
      };
    }
    builder.single = () => Promise.resolve(answer());
    builder.maybeSingle = () => Promise.resolve(answer());
    builder.then = (resolve: (value: unknown) => unknown) => resolve(answer());
    return builder;
  }
  return {
    log,
    db: { from, rpc: () => Promise.resolve({ data: null, error: null }) },
  };
}
