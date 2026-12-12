/**
 * Fake Supabase for the trigger test panel's characterization test: picker
 * rows for leads, clients and tasks, and the trigger-automation call, whose
 * answer `world.outcome` picks. Every call lands in `log`.
 */
export const log: Array<string> = [];

export type Outcome = "ok" | "failed" | "dataError" | "error" | "throw";
export const world = { outcome: "ok" as Outcome, empty: false };

const ROWS: Record<string, Array<Record<string, unknown>>> = {
  leads: [
    {
      id: "l-1",
      contact_name: "דנה",
      phone: "0501",
      email: "d@x.io",
      source: "facebook",
      status: "contacted",
      notes: "הערה",
    },
    { id: "l-2", contact_name: null, phone: null },
  ],
  clients: [
    { id: "c-1", contact_name: "לקוח", phone: "0502", status: "paused" },
    { id: "c-2" },
  ],
  tasks: [
    { id: "t-1", title: "משימה", description: "תיאור", status: "done" },
    { id: "t-2", title: null },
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
            log.push(`db ${table} ${ops.join(".")}`);
            resolve({ data: world.empty ? null : ROWS[table], error: null });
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

const ANSWERS: Record<Outcome, { data: unknown; error: unknown }> = {
  ok: {
    data: {
      success: true,
      steps: [
        { action_type: "send_whatsapp", success: true },
        { success: false, error: "no line" },
        { action_type: "custom_x", success: true },
      ],
      agent_output: "סיכום\nשורה",
    },
    error: null,
  },
  failed: { data: { success: false }, error: null },
  dataError: { data: { error: "flow stopped", steps: [] }, error: null },
  error: { data: null, error: { message: "function down" } },
  throw: { data: null, error: null },
};

export const fakeSupabase = {
  from: (table: string) => chain(table),
  functions: {
    invoke: async (name: string, options: { body: unknown }) => {
      log.push(`invoke ${name} ${JSON.stringify(options.body)}`);
      if (world.outcome === "throw") {
        throw new Error("network");
      }
      return ANSWERS[world.outcome];
    },
  },
};
