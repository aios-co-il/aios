/** Evaluate scalar filters and simple OR clauses without ignoring unsupported operators. */
export function matchesRestFilter(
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
        return matches(row[term.slice(0, dot)], term.slice(dot + 1));
      });
    return matchesTerms.some(Boolean);
  }
  return matches(row[column], expression);
}

/** The PostgREST operators the fake models, by name. */
const OPERATORS: Record<string, (value: unknown, arg: string) => boolean> = {
  eq: (value, arg) => String(value) === arg,
  neq: (value, arg) => String(value) !== arg,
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
};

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
