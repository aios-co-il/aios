/** Fake Supabase for the recipients editor: leads, clients and WhatsApp groups. */
export const calls: Array<string> = [];

export const world = { fail: false };

const ROWS: Record<string, Array<Record<string, unknown>>> = {
  leads: [
    { id: "l1", phone: "0501111111", contact_name: "דנה לוי" },
    { id: "l2", phone: "0502222222", contact_name: null },
    { id: "l3", phone: "0543333333", contact_name: "Dan Cohen" },
  ],
  clients: [
    { id: "c1", phone: "0521111111", name: 'אקמה בע"מ' },
    { id: "c2", phone: "0529999999", name: "Beta Ltd" },
  ],
  whatsapp_groups: [
    {
      id: "g1",
      group_name: "צוות מכירות",
      group_chat_id: "1203@g.us",
      is_blocked: false,
    },
    {
      id: "g2",
      group_name: "Support Team",
      group_chat_id: "1204@g.us",
      is_blocked: false,
    },
    {
      id: "g3",
      group_name: null,
      group_chat_id: "1205@g.us",
      is_blocked: false,
    },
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
