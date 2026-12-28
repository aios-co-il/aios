/** An in-memory client: rows live in arrays, and each query applies its filters to them. */
import type { DbClient } from "../_shared/supabase-clients.ts";

export type Row = Record<string, unknown>;

/** The value of a column, or of a JSON path such as metadata->a->>b. */
function valueAt(row: Row, path: string): unknown {
  return path
    .split(/->>?/)
    .reduce<unknown>((value, key) => (value as Row | null)?.[key], row);
}

/** True when both are set and the column sorts as asked; ISO times sort as text. */
function compares(value: unknown, holds: (text: string) => boolean): boolean {
  return typeof value === "string" && holds(value);
}

/** A fake client over the tables; updates change the rows in place. */
export function tableDb(tables: Record<string, Array<Row>>): DbClient {
  function from(table: string) {
    let rows = tables[table] ?? [];
    let patch: Row | null = null;
    let counting = false;

    function keep(holds: (row: Row) => boolean) {
      rows = rows.filter(holds);
      return chain;
    }

    /** Runs the query: applies the update, then answers with the rows or their count. */
    function run() {
      if (patch) {
        rows.forEach((row) => Object.assign(row, patch));
      }
      return counting
        ? { count: rows.length, data: null, error: null }
        : { data: rows.map((row) => ({ ...row })), error: null };
    }

    const chain = {
      select: (_columns: string, options?: { count?: string }) => {
        counting = options?.count === "exact";
        return chain;
      },
      update: (values: Row) => {
        patch = values;
        return chain;
      },
      eq: (path: string, wanted: unknown) =>
        keep((row) => valueAt(row, path) === wanted),
      in: (path: string, wanted: Array<unknown>) =>
        keep((row) => wanted.includes(valueAt(row, path))),
      is: (path: string, wanted: unknown) =>
        keep((row) => (valueAt(row, path) ?? null) === wanted),
      not: (path: string, _is: string, unwanted: unknown) =>
        keep((row) => (valueAt(row, path) ?? null) !== unwanted),
      lt: (path: string, limit: string) =>
        keep((row) => compares(valueAt(row, path), (text) => text < limit)),
      gt: (path: string, limit: string) =>
        keep((row) => compares(valueAt(row, path), (text) => text > limit)),
      or: (filter: string) => keep((row) => matchesAny(row, filter)),
      order: () => chain,
      limit: (most: number) => {
        rows = rows.slice(0, most);
        return chain;
      },
      maybeSingle: () => {
        const { data } = run();
        return Promise.resolve({ data: data?.[0] ?? null, error: null });
      },
      then: (ok: (result: unknown) => unknown, bad: (e: unknown) => unknown) =>
        Promise.resolve(run()).then(ok, bad),
    };
    return chain;
  }
  return { from } as unknown as DbClient;
}

/** Evaluates an or() filter: conditions split on commas outside parentheses. */
function matchesAny(row: Row, filter: string): boolean {
  return splitTop(filter).some((condition) => matches(row, condition));
}

/** Evaluates one PostgREST condition of the kinds the watchdog uses. */
function matches(row: Row, condition: string): boolean {
  if (condition.startsWith("and(")) {
    return splitTop(condition.slice(4, -1)).every((part) => matches(row, part));
  }
  const [, column, operator, operand] =
    condition.match(/^(\w+)\.(not\.is|is|in|lt)\.(.+)$/) ?? [];
  const value = row[column] ?? null;
  switch (operator) {
    case "not.is":
      return value !== null;
    case "is":
      return value === null;
    case "in":
      return operand.slice(1, -1).split(",").includes(String(value));
    case "lt":
      return compares(value, (text) => text < operand);
    default:
      throw new Error(`unsupported filter: ${condition}`);
  }
}

/** Splits on the commas that are not inside parentheses. */
function splitTop(filter: string): Array<string> {
  return filter.split(/,(?![^(]*\))/);
}
