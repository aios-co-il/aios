// The Facebook side of a characterization scenario: integrations with their
// form mappings, the Graph answer per form, and the CRM rows the dedupe and
// insert steps meet.

/** A seeded random source. */
export type Rand = {
  next: () => number;
  pick: <T>(xs: ReadonlyArray<T>) => T;
  chance: (p: number) => boolean;
};

/** A deterministic Rand for a seed (mulberry32). */
export function rand(seed: number): Rand {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    pick: (xs) => xs[Math.floor(next() * xs.length)],
    chance: (p) => next() < p,
  };
}

export const TENANT = "11111111-1111-4111-8111-111111111111";
export const OTHER = "22222222-2222-4222-8222-222222222222";
export const INT_OWN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const INT_OTHER = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const FORMS = ["form-1", "form-2", "form-3"];
const FIELD_SETS: Array<Record<string, string>> = [
  { full_name: "Dana Levi", phone_number: "+972 50-123-4567" },
  { first_name: "Avi", last_name: "Cohen", email: "Avi@Example.com" },
  { company: "Acme", phone: "050-7654321", email: "a@b.co", city: "TLV" },
  { name: "Noa", custom_q: "yes", phone_number: "12" },
  {},
];

/** One form's saved mapping. */
function formMapping(r: Rand): Record<string, unknown> {
  const m: Record<string, unknown> = {};
  if (r.chance(0.4)) {
    m.sales_person_ids = r.pick([[], ["sp-1"], ["sp-1", "sp-2"]]);
  } else if (r.chance(0.3)) {
    m.sales_person_id = "sp-legacy";
  }
  if (r.chance(0.4)) {
    m.tag_id = "tag-1";
  }
  if (r.chance(0.3)) {
    m.agency_id = "agency-1";
  }
  if (r.chance(0.5)) {
    m.field_mappings = r.pick([
      { city: "notes", custom_q: "skip" },
      { custom_q: "phone", full_name: "contact_name" },
      { email: "email", city: "address", name: "" },
    ]);
  }
  return m;
}

/** 0-3 integrations as the integrations query returns them. */
export function integrations(r: Rand, tenantId: string): Array<unknown> {
  const n = r.pick([0, 1, 1, 1, 2, 3]);
  return Array.from({ length: n }, (_, i) => {
    const forms = FORMS.filter(() => r.chance(0.5));
    return {
      id: i === 0 ? INT_OWN : `int-${i}`,
      tenant_id: r.chance(0.9) ? tenantId : OTHER,
      api_key: r.chance(0.8) ? `tok-${i}` : null,
      shared_from_integration_id: r.chance(0.25) ? `src-${i}` : null,
      settings: r.chance(0.9)
        ? {
            form_mappings: Object.fromEntries(
              forms.map((f) => [f, formMapping(r)]),
            ),
          }
        : null,
    };
  });
}

/** The Graph answer per form: leads, an API error, a throw or HTML. */
export function graphAnswers(r: Rand): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of [...FORMS, "form-x"]) {
    const kind = r.next();
    if (kind < 0.07) {
      out[f] = "throw";
    } else if (kind < 0.12) {
      out[f] = "html";
    } else if (kind < 0.22) {
      out[f] = { error: { message: `bad form ${f}`, code: 100 } };
    } else {
      const n = r.pick([0, 1, 2, 3]);
      out[f] = {
        data: Array.from({ length: n }, (_, i) => ({
          id: `lg-${f}-${i}`,
          created_time: "2026-12-01T10:00:00+0000",
          field_data: Object.entries(r.pick(FIELD_SETS)).map(([name, v]) => ({
            name,
            values: r.chance(0.9) ? [v] : [],
          })),
        })),
      };
    }
  }
  return out;
}
