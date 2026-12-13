/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows and Supabase answers */

/** The current case and everything the dialog did. */
export const im: { c: any; log: Array<string> } = { c: null, log: [] };

/** Records one observable effect. */
export function rec(kind: string, v?: unknown) {
  im.log.push(kind + " " + JSON.stringify(v ?? null));
}

/** The answer of one finished query. */
function answer(table: string, ops: Array<any>): any {
  const c = im.c;
  /** Whether the query chained this method. */
  function has(m: string) {
    return ops.some((o) => o[0] === m);
  }
  /** A PostgREST error when `on`. */
  function err(on: boolean, msg: string) {
    return on ? { message: msg } : null;
  }
  if (has("insert") && table === "lead_statuses") {
    const row = ops.find((o) => o[0] === "insert")[1];
    return c.statusInsertError
      ? { data: null, error: { message: "status" } }
      : { data: { status_key: row.status_key }, error: null };
  }
  if (has("insert") && table === "chat_tags") {
    const row = ops.find((o) => o[0] === "insert")[1];
    return { data: { id: "new-" + row.name, name: row.name }, error: null };
  }
  if (has("insert") && table === "leads") {
    const rows = ops.find((o) => o[0] === "insert")[1];
    return c.insertError
      ? { data: null, error: { message: "insert failed" } }
      : {
          data: rows.map((_: any, i: number) => ({ id: `N${i}` })),
          error: null,
        };
  }
  if (has("update") && table === "leads") {
    return { data: null, error: err(c.upsertError, "update failed") };
  }
  if (has("upsert") && table === "leads") {
    return { data: null, error: err(c.upsertError, "upsert failed") };
  }
  if (has("upsert") && table === "chat_contact_tags") {
    return { data: [], error: err(c.tagError, "tags") };
  }
  if (has("insert")) {
    return { data: null, error: null };
  }
  if (has("limit")) {
    return { data: c.maxSort, error: null };
  }
  const rows: Record<string, any> = {
    custom_fields: c.customFields,
    lead_statuses: c.statuses,
    chat_tags: c.tags,
    agencies: c.agencies,
    sales_people: c.salesPeople,
    leads: c.existingLeads,
  };
  return { data: rows[table] ?? [], error: null };
}

/** A fake PostgREST builder that records every chained call. */
export function fakeFrom(table: string) {
  const ops: Array<any> = [];
  const b: any = {};
  for (const m of [
    "select",
    "eq",
    "in",
    "order",
    "limit",
    "insert",
    "upsert",
    "update",
    "single",
  ]) {
    b[m] = (...args: Array<any>) => {
      ops.push([m, ...args]);
      return b;
    };
  }
  b.then = (res: any, rej: any) => {
    rec("db:" + table, ops);
    return Promise.resolve(answer(table, ops)).then(res, rej);
  };
  return b;
}

/** The fake auth.getUser. */
export async function fakeGetUser() {
  rec("auth.getUser");
  return { data: { user: im.c.user ? { id: "user-1" } : null } };
}
