/** Fake Supabase for the email recipients editor: leads and clients with emails. */
export const calls: Array<string> = [];

export const world = { fail: false };

const ROWS: Record<string, Array<Record<string, unknown>>> = {
  leads: [
    { id: "l1", email: "dana@x.io", contact_name: "דנה לוי" },
    { id: "l2", email: "nobody@x.io", contact_name: null },
    { id: "l3", email: "DAN@Cohen.io", contact_name: "Dan Cohen" },
  ],
  clients: [
    { id: "c1", email: "acme@acme.co.il", name: 'אקמה בע"מ' },
    { id: "c2", email: "beta@beta.io", name: "Beta Ltd" },
    { id: "c3", email: null, name: null },
  ],
};

function chain(table: string) {
  const ops: Array<string> = [];
  const proxy: unknown = new Proxy(
    {},
    {
      get(_obj, prop: string) {
        if (prop === "then") {
          return (resolve: (value: unknown) => void) => {
            calls.push(`${table} ${ops.join(".")}`);
            resolve(
              world.fail
                ? { data: null, error: { message: "down" } }
                : { data: ROWS[table] ?? [], error: null },
            );
          };
        }
        return (...args: Array<unknown>) => {
          ops.push(`${prop}(${JSON.stringify(args)})`);
          return proxy;
        };
      },
    },
  );
  return proxy;
}

export const fakeSupabase = { from: (table: string) => chain(table) };
