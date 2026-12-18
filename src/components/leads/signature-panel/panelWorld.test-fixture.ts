/** A seeded lead, tenant, saved documents and backend answers for the lead signature panel's characterization test. */

import { LEAD_DOCS, SOURCES } from "./panelRows.test-fixture";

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

type Row = Record<string, unknown>;

export type PanelWorld = {
  tenantId: string | null;
  userId: string | null;
  lead: Record<string, string | null>;
  sources: Array<Row>;
  leadDocs: Array<Row>;
  sourcesError: boolean;
  uploadError: boolean;
  insertError: boolean;
  signedUrl: string | null;
  holdUpload: boolean;
};

/** Everything the fakes saw in one run, in order. */
export const out = { log: [] as Array<string> };

/** The world the fakes answer from. */
export const state = {
  world: null as unknown as PanelWorld,
  held: [] as Array<() => void>,
};

/** The seeded world for one run. */
export function seededWorld(r: () => number): PanelWorld {
  return {
    tenantId: r() < 0.1 ? null : "t-1",
    userId: r() < 0.1 ? null : "u-1",
    lead: {
      id: "lead-1",
      contact_name: pick(r, [null, "דנה כהן", ""]),
      company_name: pick(r, [null, "אקמה"]),
      email: pick(r, [null, "dana@x.co"]),
      phone: pick(r, [null, "0501234567"]),
    },
    sources: SOURCES.filter(() => r() < 0.6),
    leadDocs: LEAD_DOCS.filter(() => r() < 0.5),
    sourcesError: r() < 0.05,
    uploadError: r() < 0.15,
    insertError: r() < 0.15,
    signedUrl: pick(r, [null, "https://signed.test/x"]),
    holdUpload: r() < 0.3,
  };
}

/** A fake supabase query chain: logs each step, answers sources or the lead's documents. */
export function fakeFrom(table: string) {
  const ops: Array<string> = [`from ${table}`];
  const chain = {
    select(c: string) {
      ops.push(`select(${c.replace(/\s+/g, " ").trim()})`);
      return chain;
    },
    eq(c: string, v: unknown) {
      ops.push(`eq(${c},${String(v)})`);
      return chain;
    },
    not(c: string, op: string, v: unknown) {
      ops.push(`not(${c},${op},${String(v)})`);
      return chain;
    },
    order(c: string, o: unknown) {
      ops.push(`order(${c},${JSON.stringify(o)})`);
      out.log.push(`db ${ops.join(" ")}`);
      const w = state.world;
      const isLead = ops.some((o2) => o2.startsWith("eq(lead_id"));
      if (!isLead && w.sourcesError) {
        return Promise.resolve({ data: null, error: new Error("db down") });
      }
      return Promise.resolve({
        data: isLead ? w.leadDocs : w.sources,
        error: null,
      });
    },
  };
  return chain;
}

/** The fake storage bucket. */
export function fakeBucket(bucket: string) {
  return {
    async upload(path: string, file: File) {
      out.log.push(`upload ${bucket} ${path} ${file.name}`);
      if (state.world.holdUpload) {
        await new Promise<void>((resolve) => state.held.push(resolve));
      }
      return {
        error: state.world.uploadError ? new Error("upload denied") : null,
      };
    },
    async createSignedUrl(path: string, ttl: number) {
      out.log.push(`sign ${bucket} ${path} ${ttl}`);
      const url = state.world.signedUrl;
      return { data: url ? { signedUrl: url } : null };
    },
  };
}
