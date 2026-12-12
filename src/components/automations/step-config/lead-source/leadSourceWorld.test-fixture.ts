/**
 * Fake Supabase for the lead-source characterization test: clients for
 * routing, sync-facebook-leads and the recent-leads read, all recorded.
 * Pins the time zone: the pull ranges start at local midnight.
 */
process.env.TZ = "Asia/Jerusalem";

export const calls: Array<string> = [];
export const world = { leads: 0, clients: 0, syncFails: false };

const NOTES =
  "הערה\n--- שדות טופס פייסבוק ---\nעיר: תל אביב\nתקציב: 5000\nשורה בלי נקודתיים\n: ריק\nריק:";
const LEADS = [
  {
    id: "l-1",
    contact_name: "דנה",
    company_name: "מאפה",
    phone: "0501",
    email: "d@x.co",
    source: "facebook",
    status: "new",
    notes: NOTES,
    created_at: "2026-12-10T10:00:00Z",
  },
  {
    id: "l-2",
    contact_name: "יוסי",
    notes: null,
    created_at: "2026-12-09T10:00:00Z",
  },
  {
    id: "l-3",
    status: "contacted",
    notes: "f-1",
    created_at: "2026-12-01T10:00:00Z",
  },
];
const CLIENTS = [
  { id: "c-1", name: "לקוח א", contact_name: "רון", phone: "0502" },
  { id: "c-2", name: null, contact_name: null, phone: null },
];

function result(table: string) {
  if (table === "clients") {
    return { data: CLIENTS.slice(0, world.clients), error: null };
  }
  if (world.leads === 2) {
    throw new Error("network");
  }
  return { data: world.leads === 1 ? LEADS : [], error: null };
}

function chain(table: string) {
  const ops: Array<string> = [];
  const proxy: unknown = new Proxy(
    {},
    {
      get(_obj, prop: string) {
        if (prop === "then") {
          return (
            resolve: (value: unknown) => void,
            reject: (reason: unknown) => void,
          ) => {
            calls.push(`${table} ${ops.join(".")}`);
            try {
              resolve(result(table));
            } catch (err) {
              reject(err);
            }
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

export const fakeSupabase = {
  from: (table: string) => chain(table),
  functions: {
    invoke: async (name: string, options: unknown) => {
      calls.push(`invoke ${name} ${JSON.stringify(options)}`);
      if (world.syncFails) {
        throw new Error("sync down");
      }
      return { data: {}, error: null };
    },
  },
};
