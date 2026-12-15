/** A seeded tenant of leads, clients and contacts for the signature contact picker's characterization test. */

/** A small seeded PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks one item of `list`. */
export function pick<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

type Row = Record<string, string | null>;

export type PickerWorld = {
  tenantId: string | null;
  leads: Array<Row>;
  clients: Array<Row>;
  contacts: Array<Row>;
  failTable: string | null;
  hold: boolean;
};

/** Everything the fakes saw in one run, in order. */
export const out = { log: [] as Array<string> };

/** The world the fakes answer from, and reads waiting for "release". */
export const state = {
  world: null as unknown as PickerWorld,
  held: [] as Array<() => void>,
};

const NAMES = [null, "", "דנה כהן", "Avi Levi", "משה", "Ruth Ann Smith"];
const COMPANIES = [null, "", "אקמה בעמ", "Beta Ltd"];
const EMAILS = [null, "", "dana@x.co", "AVI@Beta.com", "m@m.il"];
const PHONES = [null, "", "0501234567", "+972-52-111"];
const ROLES = [null, "", "מנכל", "CFO"];

function lead(r: () => number, i: number): Row {
  return {
    id: `ld-${i}`,
    contact_name: pick(r, NAMES),
    company_name: pick(r, COMPANIES),
    email: pick(r, EMAILS),
    phone: pick(r, PHONES),
  };
}

function client(r: () => number, i: number): Row {
  return {
    id: `cl-${i}`,
    name: pick(r, ["", "Gamma", "סטודיו דלתא", "Omega Co"]),
    contact_name: pick(r, NAMES),
    email: pick(r, EMAILS),
    phone: pick(r, PHONES),
  };
}

function contact(r: () => number, i: number, clients: Array<Row>): Row {
  return {
    id: `cc-${i}`,
    client_id: clients.length ? pick(r, clients).id : "cl-x",
    contact_name: pick(r, ["דני רון", "Lior", "Sara Bat Cohen", ""]),
    email: pick(r, EMAILS),
    phone: pick(r, PHONES),
    role: pick(r, ROLES),
  };
}

/** The seeded world for one run. */
export function seededWorld(r: () => number): PickerWorld {
  function n(max: number) {
    return Math.floor(r() * (max + 1));
  }
  const leads = Array.from({ length: n(5) }, (_, i) => lead(r, i));
  const clients = Array.from({ length: n(4) }, (_, i) => client(r, i));
  const contacts = Array.from({ length: n(5) }, (_, i) =>
    contact(r, i, clients),
  );
  return {
    tenantId: r() < 0.1 ? pick(r, [null, ""]) : "t-1",
    leads,
    clients,
    contacts,
    failTable:
      r() < 0.15 ? pick(r, ["leads", "clients", "client_contacts"]) : null,
    hold: r() < 0.3,
  };
}

function answer(table: string) {
  const w = state.world;
  if (w.failTable === table) {
    return { data: null, error: new Error(`${table} down`) };
  }
  if (table === "leads") {
    return { data: w.leads, error: null };
  }
  if (table === "clients") {
    return { data: w.clients, error: null };
  }
  return { data: w.contacts, error: null };
}

/** A fake supabase query chain: logs each step and answers when awaited. */
export function fakeFrom(table: string) {
  const ops: Array<string> = [`from ${table}`];
  function add(op: string) {
    ops.push(op);
    return chain;
  }
  const chain = {
    select: (c: string) => add(`select(${c})`),
    eq: (c: string, v: unknown) => add(`eq(${c},${String(v)})`),
    is: (c: string, v: unknown) => add(`is(${c},${String(v)})`),
    in: (c: string, v: unknown) => add(`in(${c},${JSON.stringify(v)})`),
    order: (c: string) => add(`order(${c})`),
    limit: (n: number) => add(`limit(${n})`),
    then(ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) {
      out.log.push(`db ${ops.join(" ")}`);
      const wait = state.world.hold
        ? new Promise<void>((resolve) => state.held.push(resolve))
        : Promise.resolve();
      return wait.then(() => answer(table)).then(ok, bad);
    },
  };
  return chain;
}
