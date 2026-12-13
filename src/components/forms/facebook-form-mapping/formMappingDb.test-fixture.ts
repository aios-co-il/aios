/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows and Supabase answers */

/** The current case and everything the section did. */
export const fm: { c: any; log: Array<string> } = { c: null, log: [] };

/** Records one observable effect. */
export function rec(kind: string, v?: unknown) {
  fm.log.push(kind + " " + JSON.stringify(v ?? null));
}

/** A fake PostgREST builder for clients and tenant_integrations. */
export function fakeFrom(table: string) {
  const ops: Array<any> = [];
  const b: any = {};
  for (const m of [
    "select",
    "eq",
    "order",
    "update",
    "maybeSingle",
    "single",
  ]) {
    b[m] = (...args: Array<any>) => {
      ops.push([m, ...args]);
      return b;
    };
  }
  b.then = (res: any, rej: any) => {
    rec("db:" + table, ops);
    let out: any = { data: null, error: null };
    const cols = ops.find((o) => o[0] === "select")?.[1];
    if (table === "clients") {
      out = {
        data: [
          { id: "cl-1", name: "Dentiq", contact_name: null, phone: "050" },
          { id: "cl-2", name: null, contact_name: "Ron", phone: null },
        ],
        error: null,
      };
    } else if (ops.some((o) => o[0] === "update")) {
      out = { error: fm.c.updateError ? { message: "update failed" } : null };
    } else if (cols === "settings") {
      out = { data: { settings: fm.c.settings }, error: null };
    }
    return Promise.resolve(out).then(res, rej);
  };
  return b;
}

/** The fake functions.invoke. */
export async function fakeInvoke(name: string, opts: any) {
  rec("invoke:" + name, opts);
  if (name === "facebook-auth") {
    return fm.c.subscribeError
      ? { data: null, error: { message: "sub" } }
      : { data: {}, error: null };
  }
  if (opts?.body?.integration_id) {
    return serverAnswer(opts.body);
  }
  if (!opts?.body?.page_id) {
    return fm.c.pages;
  }
  return { data: { forms: fm.c.forms }, error: null };
}

/** get-facebook-forms for integration_id: the source's token stays on the server. */
function serverAnswer(body: any) {
  if (!fm.c.sourceKey) {
    return { data: { no_token: true, pages: [], forms: [] }, error: null };
  }
  if (body.page_id) {
    return { data: { forms: fm.c.forms }, error: null };
  }
  const pages = fm.c.pages.data?.pages;
  if (!pages) {
    return fm.c.pages;
  }
  const held = pages.map((p: any) => ({
    id: p.id,
    name: p.name,
    has_token: !!p.access_token,
  }));
  return { ...fm.c.pages, data: { pages: held } };
}
