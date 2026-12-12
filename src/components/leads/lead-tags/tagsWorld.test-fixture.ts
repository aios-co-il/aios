/** A seeded tenant, tags and backend answers for the lead tag selector's characterization test. */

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

export type Tag = { id: string; name: string; color: string };

export type TagsWorld = {
  tenantId: string | null;
  hasUser: boolean;
  hasSession: boolean;
  tags: Array<Tag>;
  leadTagIds: Array<string>;
  initialTagIds: Array<string> | undefined;
  badgeTagIds: Array<string>;
  tagsError: boolean;
  readError: boolean;
  writeError: boolean;
  holdWrites: boolean;
  seedBulk: boolean;
};

/** Everything the fakes saw in one run, in order. */
export const out = { log: [] as Array<string> };

/** The world the fakes answer from, and writes waiting for "release". */
export const state = {
  world: null as unknown as TagsWorld,
  held: [] as Array<() => void>,
};

const TAGS: Array<Tag> = [
  { id: "tg-1", name: "VIP", color: "#ff0000" },
  { id: "tg-2", name: "חם", color: "#00aa00" },
  { id: "tg-3", name: "vip ישן", color: "#0000ff" },
  { id: "tg-4", name: "Follow up", color: "#888888" },
  { id: "tg-5", name: "קר", color: "#123456" },
];

const subset = (r: () => number, p: number) =>
  TAGS.map((t) => t.id).filter(() => r() < p);

/** The seeded world for one run. */
export function seededWorld(r: () => number): TagsWorld {
  return {
    tenantId: r() < 0.1 ? null : "t-1",
    hasUser: r() < 0.9,
    hasSession: r() < 0.9,
    tags: TAGS.filter(() => r() < 0.75),
    leadTagIds: subset(r, 0.4),
    initialTagIds: r() < 0.4 ? undefined : subset(r, 0.4),
    badgeTagIds: [...subset(r, 0.5), ...(r() < 0.2 ? ["tg-9"] : [])],
    tagsError: r() < 0.05,
    readError: r() < 0.05,
    writeError: r() < 0.2,
    holdWrites: r() < 0.3,
    seedBulk: r() < 0.6,
  };
}

function answer(ops: Array<string>) {
  const w = state.world;
  const text = ops.join(" ");
  if (text.startsWith("from chat_tags")) {
    return w.tagsError
      ? { data: null, error: new Error("tags down") }
      : { data: w.tags, error: null };
  }
  if (text.includes("select(tag_id)")) {
    return w.readError
      ? { data: null, error: new Error("read down") }
      : { data: w.leadTagIds.map((tag_id) => ({ tag_id })), error: null };
  }
  return { data: null, error: w.writeError ? new Error("write denied") : null };
}

/** A fake supabase query chain: logs each step and answers when awaited. */
export function fakeFrom(table: string) {
  const ops: Array<string> = [`from ${table}`];
  const add = (op: string) => {
    ops.push(op);
    return chain;
  };
  const chain = {
    select: (c: string) => add(`select(${c})`),
    eq: (c: string, v: unknown) => add(`eq(${c},${String(v)})`),
    order: (c: string, o: unknown) => add(`order(${c},${JSON.stringify(o)})`),
    delete: () => add("delete"),
    insert: (row: unknown) => add(`insert(${JSON.stringify(row)})`),
    then(ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) {
      out.log.push(`db ${ops.join(" ")}`);
      const write = ops.includes("delete") || ops[1]?.startsWith("insert");
      const wait =
        write && state.world.holdWrites
          ? new Promise<void>((resolve) => state.held.push(resolve))
          : Promise.resolve();
      return wait.then(() => answer(ops)).then(ok, bad);
    },
  };
  return chain;
}

/** The fake auth: a user and a session, unless the world has none. */
export const fakeAuth = {
  async getUser() {
    out.log.push("auth getUser");
    return { data: { user: state.world.hasUser ? { id: "u-1" } : null } };
  },
  async getSession() {
    out.log.push("auth getSession");
    const session = state.world.hasSession ? { user: { id: "u-1" } } : null;
    return { data: { session } };
  },
};
