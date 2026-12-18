/** Seeded signed documents, signers and backend answers for the signed-signature review's characterization test. */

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

type R = () => number;
type Row = Record<string, unknown>;

/** Everything the fakes saw in one run, in order. */
export const out = {
  log: [] as Array<string>,
  held: [] as Array<() => void>,
};

export type ReviewWorld = {
  doc: Row;
  signers: Array<Row>;
  tenantId: string | null | undefined;
  urls: Record<
    string,
    { resolvedUrl: string | null; loading: boolean; error: string | null }
  >;
  linkedRow: Row | null;
  linkedError: boolean;
  leads: Array<Row>;
  clients: Array<Row>;
  leadsError: boolean;
  clientsError: boolean;
  updateError: boolean;
  holdUpdate: boolean;
};

/** The world the fakes answer from. */
export const state = { world: null as unknown as ReviewWorld };

function seededUrl(r: R) {
  return pick(r, [
    { resolvedUrl: "https://files.test/a.pdf", loading: false, error: null },
    { resolvedUrl: "https://files.test/a.png", loading: false, error: null },
    { resolvedUrl: null, loading: true, error: null },
    { resolvedUrl: null, loading: false, error: "הקובץ לא נמצא" },
  ]);
}

/** The seeded world for one run. */
export function seededWorld(r: R): ReviewWorld {
  const link = pick(r, ["none", "none", "lead", "client"]);
  const fileUrl = pick(r, [null, "t/orig.pdf", "t/orig.PNG", "t/orig.docx"]);
  const signed = pick(r, [null, "t/signed.pdf", "t/signed"]);
  return {
    doc: {
      id: "doc-1",
      title: "הסכם",
      content: pick(r, [null, "", "תוכן\nשורה"]),
      file_url: fileUrl,
      signed_file_url: signed,
      lead_id: link === "lead" ? "lead-1" : null,
      client_id: link === "client" ? "client-1" : null,
      tenant_id: "t-1",
    },
    signers: [
      {
        id: "s-1",
        name: "דנה",
        email: "d@x.co",
        status: "signed",
        signed_at: "2026-11-03T10:15:00Z",
      },
      {
        id: "s-2",
        name: "רון",
        email: "r@x.co",
        status: "declined",
        signed_at: null,
      },
      { id: "s-3", name: "אבי", email: "a@x.co", status: "pending" },
    ].filter(() => r() < 0.6),
    tenantId: pick(r, ["t-1", "t-1", null, undefined]),
    urls: {
      "t/signed.pdf": seededUrl(r),
      "t/signed": seededUrl(r),
      [String(fileUrl)]: seededUrl(r),
    },
    linkedRow: pick(r, [
      null,
      { contact_name: "דנה", company_name: "אקמה", name: "לקוח א" },
      { contact_name: null, company_name: "אקמה", name: null },
      { contact_name: null, company_name: null, name: "" },
    ]),
    linkedError: r() < 0.1,
    leads: [
      { id: "l-1", contact_name: "דנה", company_name: null },
      { id: "l-2", contact_name: null, company_name: "גמא" },
      { id: "l-3", contact_name: null, company_name: null },
    ].filter(() => r() < 0.6),
    clients: [
      { id: "c-1", name: "בטא" },
      { id: "c-2", name: "" },
    ].filter(() => r() < 0.6),
    leadsError: r() < 0.08,
    clientsError: r() < 0.08,
    updateError: r() < 0.2,
    holdUpdate: r() < 0.4,
  };
}
