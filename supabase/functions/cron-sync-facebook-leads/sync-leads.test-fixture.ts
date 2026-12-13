// Facebook leads a seeded cron-sync-facebook-leads run reads from the Graph
// API, for sync-world.test-fixture.ts: each form's pages and each lead's
// fields depend only on the seed and the form, never on call order. Also the
// form mappings an integration's settings hold.

export type Row = Record<string, unknown>;

/** A number in [0, n) from the seed and a key (FNV-1a). */
export function pick(seed: number, key: string, n: number): number {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < key.length; i++) {
    h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  }
  return (h >>> 0) % n;
}

const FIELD_SETS: Array<Array<[string, string]>> = [
  [
    ["full_name", "Dana Levi"],
    ["phone_number", "+972541234567"],
    ["email", "dana@example.test"],
  ],
  [
    ["first_name", "Avi"],
    ["last_name", "Cohen"],
    ["phone", "0521112222"],
  ],
  [
    ["שם מלא", "רות"],
    ["טלפון נייד", "0509998888"],
    ["כתובת אימייל", "rut@example.test"],
    ["מה התקציב שלך?", "5000"],
  ],
  [
    ["company", "Acme"],
    ["name", "Moshe"],
    ["email_address", "m@example.test"],
    ["האם יש לך אתר", ""],
  ],
  [],
];

export function leadsPage(
  seed: number,
  formId: string,
  page: number,
): { status: number; body: unknown } {
  const key = `${formId}:${page}`;
  if (pick(seed, `fail:${key}`, 7) === 0) {
    return {
      status: 400,
      body: { error: { message: `bad form ${formId}`, code: 100 } },
    };
  }
  const count = pick(seed, `count:${key}`, 4);
  const data = Array.from({ length: count }, (_, i) => {
    const id = `lg-${formId}-${page}-${i}`;
    const set = FIELD_SETS[pick(seed, `fields:${id}`, FIELD_SETS.length)];
    const lead: Record<string, unknown> = {
      id,
      field_data: set.map(([name, value]) => ({
        name,
        values: value ? [value] : [],
      })),
    };
    if (pick(seed, `time:${id}`, 3)) {
      lead.created_time = "2026-12-01T10:00:00+0000";
    }
    if (pick(seed, `nofields:${id}`, 9) === 0) {
      delete lead.field_data;
    }
    return lead;
  });
  const more = page < 2 && pick(seed, `more:${key}`, 3) === 0;
  return {
    status: 200,
    body: {
      data,
      ...(more
        ? {
            paging: {
              next: `https://graph.facebook.com/v19.0/${formId}/leads?after=p${page + 1}`,
            },
          }
        : {}),
    },
  };
}

const FIELD_MAPS: Array<Record<string, string>> = [
  {},
  { full_name: "contact_name", phone_number: "phone", email: "notes" },
  { "שם מלא": "contact_name", "מה התקציב שלך?": "notes", phone: "skip" },
  { company: "company_name", name: "", first_name: "contact_name" },
];

export function mapping(rnd: () => number, formId: string): Row {
  const m: Row = {
    form_id: formId,
    form_name: rnd() < 0.8 ? `Form ${formId}` : "",
    agency_id: rnd() < 0.8 ? "AG1" : "",
    field_mappings: FIELD_MAPS[Math.floor(rnd() * FIELD_MAPS.length)],
  };
  const c = rnd();
  if (c < 0.5) {
    m.client_id = "C1";
  } else if (c < 0.6) {
    m.client_id = null;
  }
  if (rnd() < 0.3) {
    m.create_crm_lead = false;
  } else {
    const explicit = rnd() < 0.3;
    if (explicit) {
      m.create_crm_lead = true;
    }
  }
  const sp = rnd();
  m.sales_person_id = sp < 0.3 ? "SP1" : sp < 0.6 ? "none" : null;
  if (rnd() < 0.4) {
    m.tag_id = "TAG1";
  }
  return m;
}
