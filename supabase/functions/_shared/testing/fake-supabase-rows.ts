/**
 * The rows a PostgREST query string selects from an in-memory table, for fake-supabase-http.ts:
 * its filters applied (an operator the fake does not model throws), then its limit.
 */

export type Row = Record<string, unknown>;

const CONTROL_PARAMS = ["select", "order", "limit", "offset", "columns"];

/** Rows matching every filter param, cut to `limit`; `order` is not applied. */
export function selectRows(
  rows: Array<Row>,
  params: URLSearchParams,
): Array<Row> {
  const filters = [...params].filter(([key]) => !CONTROL_PARAMS.includes(key));
  const out = rows.filter((row) =>
    filters.every(([col, expr]) => matchesRestFilter(row, col, expr)),
  );
  const limit = Number(params.get("limit"));

  return limit > 0 ? out.slice(0, limit) : out;
}

/** Evaluate scalar filters and simple OR clauses without ignoring unsupported operators. */
function matchesRestFilter(
  row: Record<string, unknown>,
  column: string,
  expression: string,
): boolean {
  if (column === "or") {
    if (!expression.startsWith("(") || !expression.endsWith(")")) {
      throw new Error("fake-supabase-http: malformed OR filter");
    }

    const matchesTerms = expression
      .slice(1, -1)
      .split(",")
      .map((term) => {
        const dot = term.indexOf(".");

        if (dot < 1) {
          throw new Error("fake-supabase-http: malformed OR term");
        }

        return matches(
          columnValue(row, term.slice(0, dot)),
          term.slice(dot + 1),
        );
      });

    return matchesTerms.some(Boolean);
  }

  return matches(columnValue(row, column), expression);
}

/**
 * A column's value, one text field of a jsonb column (`context->>source`), or a
 * column of an inner-joined row (`clients.tenant_id`), seeded inside the row.
 */
function columnValue(row: Row, column: string): unknown {
  const [name, key] = column.split(/->>|\./);
  return key === undefined ? row[name] : (Object(row[name]) as Row)[key];
}

/** The PostgREST operators the fake models, by name. */
const OPERATORS: Record<string, (value: unknown, arg: string) => boolean> = {
  eq: (value, arg) => String(value) === arg,
  // SQL: null <> x is null, so a row without the value is not selected.
  neq: (value, arg) => value != null && String(value) !== arg,
  is: (value, arg) => (arg === "null" ? value == null : String(value) === arg),
  in: (value, arg) =>
    arg
      .replace(/^\(|\)$/g, "")
      .split(",")
      .includes(String(value)),
  lt: (value, arg) => value != null && compare(value, arg) < 0,
  lte: (value, arg) => value != null && compare(value, arg) <= 0,
  gt: (value, arg) => value != null && compare(value, arg) > 0,
  gte: (value, arg) => value != null && compare(value, arg) >= 0,
  like: (value, arg) => value != null && likePattern(arg).test(String(value)),
};

/** A PostgREST like. pattern as a regex: % or * is any run, _ is one character. */
function likePattern(arg: string): RegExp {
  const escaped = arg.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${escaped.replace(/[%*]/g, ".*").replace(/_/g, ".")}$`);
}

/** Whether a value passes one PostgREST filter expression; an operator the fake does not model throws. */
function matches(value: unknown, expr: string): boolean {
  if (expr.startsWith("not.")) {
    return !matches(value, expr.slice(4));
  }
  const dot = expr.indexOf(".");
  const op = OPERATORS[expr.slice(0, dot)];
  if (!op) {
    throw new Error(`fake-supabase-http: unsupported filter "${expr}"`);
  }
  return op(value, expr.slice(dot + 1));
}

/** Orders a column value against a filter argument: as numbers when both are, else as text. */
function compare(value: unknown, arg: string): number {
  const x = String(value);
  if (x !== "" && arg !== "" && !isNaN(Number(x)) && !isNaN(Number(arg))) {
    return Number(x) - Number(arg);
  }
  if (x === arg) {
    return 0;
  }
  return x < arg ? -1 : 1;
}
