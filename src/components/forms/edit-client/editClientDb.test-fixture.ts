/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows and Supabase answers */

/** The current case and everything the dialog did. */
export const ec: { c: any; log: Array<string> } = { c: null, log: [] };

/** Records one observable effect. */
export function rec(kind: string, v?: unknown) {
  ec.log.push(kind + " " + JSON.stringify(v ?? null));
}

/** A PostgREST error when `on`. */
function err(on: unknown, message = "boom"): any {
  return on ? { message, code: "X" } : null;
}

/** The answer of a write. */
function writeAnswer(table: string, kind: string): any {
  const c = ec.c;
  if (table === "client_contacts" && kind === "insert") {
    const e = c.contactInsertError;
    return { data: null, error: e === null ? null : { message: e } };
  }
  if (table === "client_contacts") {
    return { data: null, error: err(c.contactDeleteError) };
  }
  if (table === "client_team" && kind === "insert") {
    return { data: null, error: err(c.teamInsertError) };
  }
  if (table === "client_team" && kind === "delete") {
    return { data: null, error: err(c.teamDeleteError) };
  }
  if (table === "client_team") {
    return { data: null, error: err(c.teamUpdateError) };
  }
  if (table === "clients") {
    return c.clientUpdateError
      ? { data: null, error: err(true, "rls") }
      : { data: c.updatedRows, error: null };
  }
  return { data: null, error: err(c.financialWriteError, "fin") };
}

/** The answer of a read. */
function readAnswer(table: string): any {
  const c = ec.c;
  if (table === "tenant_users") {
    return c.tenantUsersError
      ? { data: null, error: err(true, "tu") }
      : { data: c.tenantUsers, error: null };
  }
  if (table === "profiles") {
    return c.profilesError
      ? { data: null, error: err(true, "pr") }
      : { data: c.profiles, error: null };
  }
  if (table === "client_contacts") {
    return { data: c.contacts, error: null };
  }
  if (table === "client_team") {
    return { data: c.teamExisting ? { id: "a9" } : null, error: null };
  }
  if (table === "client_tenant_financial_data") {
    const e = c.financialReadError;
    return { data: c.financialRow, error: e ? { message: e, code: e } : null };
  }
  if (table === "finance") {
    return { data: c.expenses, error: null };
  }
  return { data: null, error: null };
}

/** A fake PostgREST builder that records every chained call. */
export function fakeFrom(table: string) {
  const ops: Array<any> = [];
  let kind = "select";
  const b: any = {};
  for (const m of [
    "select",
    "eq",
    "in",
    "not",
    "order",
    "gte",
    "lt",
    "maybeSingle",
    "insert",
    "update",
    "upsert",
    "delete",
  ]) {
    b[m] = (...args: Array<any>) => {
      ops.push([m, ...args]);
      if (["insert", "update", "upsert", "delete"].includes(m)) {
        kind = m;
      }
      return b;
    };
  }
  b.then = (res: any, rej: any) => {
    rec("db:" + table, ops);
    const out =
      kind === "select" ? readAnswer(table) : writeAnswer(table, kind);
    return Promise.resolve(out).then(res, rej);
  };
  return b;
}
