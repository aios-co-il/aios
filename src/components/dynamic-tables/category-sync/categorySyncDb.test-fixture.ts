/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows and Supabase answers */

/** The current seeded case and the calls recorded per table channel. */
export const cs: { c: any; log: Record<string, Array<string>> } = {
  c: null,
  log: {},
};

/** The table index a call belongs to, from the ids it carries. */
export function channelOf(v: string): string {
  const m = /"(?:t|c|a)(\d)"/.exec(v);
  return m ? `t${m[1]}` : "global";
}

/** Records one call on the channel of the table it names. */
export function rec(kind: string, v: unknown) {
  const s = kind + " " + JSON.stringify(v ?? null);
  (cs.log[channelOf(s)] ||= []).push(s);
}

/** The case data of the table a call names. */
function perOf(s: string): any {
  const ch = channelOf(s);
  return ch === "global" ? null : cs.c.per[Number(ch.slice(1))];
}

/** A fake PostgREST builder that answers from the current case. */
export function fakeFrom(table: string) {
  const ops: Array<any> = [];
  const b: any = {};
  for (const m of [
    "select",
    "eq",
    "in",
    "not",
    "order",
    "limit",
    "maybeSingle",
    "delete",
    "insert",
  ]) {
    b[m] = (...args: Array<any>) => {
      ops.push([m, ...args]);
      return b;
    };
  }
  b.then = (res: any, rej: any) => {
    const s = JSON.stringify([table, ops]);
    rec("db", [table, ops]);
    const p = perOf(s);
    let out: any = { data: null, error: null };
    if (table === "clients") {
      out = { data: p?.client ?? null, error: null };
    } else if (table === "agency_tenant_access") {
      out = { data: p?.agency ?? null, error: null };
    } else if (table === "ahrefs_reports") {
      const full = ops.some((o) => o[0] === "select" && o[1] === "*");
      out =
        full && p?.readError
          ? { data: null, error: { message: "read fail" } }
          : { data: p?.reports ?? [], error: null };
    } else if (ops.some((o) => o[0] === "insert") && p?.insertError) {
      out = { error: { message: "insert fail" } };
    }
    return Promise.resolve(out).then(res, rej);
  };
  return b;
}

/** The fake functions.invoke. */
export async function fakeInvoke(name: string, opts: any) {
  rec("invoke:" + name, opts);
  const p = perOf(JSON.stringify(opts ?? null));
  if (name === "crm-tables") {
    return { data: {}, error: null };
  }
  if (p?.invokeError) {
    return { data: null, error: new Error(name + " failed") };
  }
  return {
    data: name === "fetch-ahrefs-snapshot" ? p?.fetchData : {},
    error: null,
  };
}
