import type { Scenario } from "./characterization-network.test-fixture.ts";
import {
  ahrefsAnswer,
  reportRows,
  seeded,
  type Random,
} from "./characterization-data.test-fixture.ts";

// Seeded scenarios for handler.characterization.test.ts: callers, bodies,
// CRM tables and their settings, stored reports and Ahrefs answers.

export const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "33333333-3333-4333-8333-333333333333";
const DOMAINS = ["https://www.Example.co.il/a", "example.co.il", "other.com"];

/** `count` scenarios, each from its own seed. */
export function scenarios(count: number): Array<Scenario> {
  return Array.from({ length: count }, (_, seed) => scenario(seed));
}

/** Integration settings of the synced table. */
function settingsOf(r: Random): Record<string, unknown> {
  const { pick, chance } = r;
  const s: Record<string, unknown> = {};
  const source = pick(["ahrefs_reports", "seo_unified", undefined, "x"]);
  if (source) {
    s.data_source = source;
  }
  for (const k of ["targetDomain", "target", "domain"]) {
    if (chance(0.3)) {
      s[k] = pick(DOMAINS);
    }
  }
  if (chance(0.4)) {
    s[pick(["reportType", "dataType"])] = pick(DATA_TYPES);
  }
  if (chance(0.3)) {
    s.country = pick(["us", "il"]);
  }
  if (chance(0.3)) {
    s.limit = pick([10, 50]);
  }
  if (chance(0.4)) {
    s[pick(["clientId", "client_id"])] = "client-s";
  }
  return s;
}

const DATA_TYPES = [
  "site_explorer",
  "backlinks",
  "organic_traffic",
  "referring_domains",
  "nope",
];

/** One request and the world it meets. */
function scenario(seed: number): Scenario {
  const r = seeded(seed);
  const { pick, chance } = r;
  const config = chance(0.5)
    ? {
        target: chance(0.6) ? pick(DOMAINS) : undefined,
        dataType: chance(0.7) ? pick(DATA_TYPES) : undefined,
        country: chance(0.3) ? "de" : undefined,
        limit: chance(0.3) ? 5 : undefined,
      }
    : undefined;
  const id = pick(["tableId", "table_id", "tableId", "none"]);
  const tableTenant = pick([TENANT, TENANT, OTHER]);
  return {
    name: `seed-${seed}`,
    options: chance(0.03),
    env: {
      SUPABASE_URL: "http://sb.test",
      SUPABASE_SERVICE_ROLE_KEY: "svc-key",
      SUPABASE_ANON_KEY: "anon-key",
      AHREFS_API_KEY: chance(0.93) ? "ahrefs-key" : null,
    },
    auth: pick([
      "Bearer user-ok",
      "Bearer user-ok",
      "Bearer user-ok",
      "Bearer user-ok",
      "Bearer user-ok",
      "Bearer bad",
      undefined,
    ]),
    rawBody: chance(0.03) ? "{not json" : undefined,
    body: { ...(id === "none" ? {} : { [id]: "table-1" }), config },
    data: {
      "GET user_active_tenant": chance(0.9) ? [{ tenant_id: TENANT }] : [],
      "GET crm_tables": chance(0.9)
        ? [
            {
              tenant_id: tableTenant,
              client_id: chance(0.6) ? "client-t" : null,
              integration_settings: chance(0.9) ? settingsOf(r) : null,
            },
          ]
        : [],
      "GET ahrefs_reports": reportRows(r),
      // Membership of the table's organization and the super admin flag.
      "GET tenant_users":
        tableTenant === TENANT && chance(0.9) ? [{ user_id: "member" }] : [],
      "POST rpc/is_super_admin": chance(0.1),
      "GET crm_fields": ["keyword", "url", "backlinks", "domain_rating"]
        .filter(() => chance(0.4))
        .map((key) => ({ key })),
    },
    fail: chance(0.15)
      ? [
          pick([
            "GET ahrefs_reports",
            "POST crm_records",
            "GET crm_tables",
            "POST crm_fields",
          ]),
        ]
      : [],
    ahrefs: ahrefsAnswer(r),
  };
}
