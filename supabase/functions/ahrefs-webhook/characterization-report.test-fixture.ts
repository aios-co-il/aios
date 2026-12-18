// One report body for the characterization scenarios: every alias of every
// field, keyword lists of several shapes, and missing fields.
// deno-lint-ignore-file no-explicit-any
import { chance, pick, type Rand } from "./characterization.test-fixture.ts";

/** A keyword row as Ahrefs-like senders shape it. */
function keyword(r: Rand, i: number): Record<string, unknown> {
  const k: Record<string, unknown> = {
    keyword: pick(r, [`kw${i}`, undefined, 7]),
  };
  if (chance(r, 0.7)) {
    k.position = pick(r, [1, 4, 12, null]);
  }
  if (chance(r, 0.6)) {
    k.position_prev_month = pick(r, [2, 9, null]);
  }
  if (chance(r, 0.6)) {
    k.traffic = pick(r, [0, 30]);
  }
  if (chance(r, 0.4)) {
    k.traffic_prev_month = 11;
  }
  if (chance(r, 0.5)) {
    k.volume = 900;
  }
  if (chance(r, 0.4)) {
    k.kd = 33;
  }
  if (chance(r, 0.4)) {
    k.cpc = 1.5;
  }
  if (chance(r, 0.4)) {
    k.url = "https://a.co/p";
  }
  return k;
}

/** The report_data a sender posts. */
function reportData(r: Rand): unknown {
  if (chance(r, 0.15)) {
    return pick(r, [null, "text", 5]);
  }
  const d: Record<string, unknown> = {};
  if (chance(r, 0.7)) {
    d.snapshot = {
      dr: 41,
      org_traffic: 1200,
      org_keywords_top3: 4,
      referring_domains: 80,
    };
  }
  if (chance(r, 0.6)) {
    d.organic_keywords = chance(r, 0.9)
      ? Array.from({ length: pick(r, [0, 1, 3]) }, (_, i) => keyword(r, i))
      : "bad";
  }
  if (chance(r, 0.4)) {
    d.tracked_keywords = Array.from({ length: pick(r, [1, 2]) }, (_, i) =>
      keyword(r, i + 10),
    );
  }
  return d;
}

/** Sets one of the aliases of a field, or none. */
function alias(
  r: Rand,
  o: Record<string, unknown>,
  names: Array<string>,
  values: Array<unknown>,
) {
  const name = pick(r, [...names, null]);
  if (name) {
    o[name] = pick(r, values);
  }
}

/** One report as the webhook receives it. */
export function reportOf(r: Rand): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  alias(r, o, ["tenant_id", "tenantId"], ["T-body", ""]);
  alias(r, o, ["client_id", "clientId"], ["C-body", null]);
  alias(r, o, ["agency_id", "agencyId"], ["A-1"]);
  alias(
    r,
    o,
    ["domain", "domain", "domain", "target", "url", "site"],
    ["a.co", "b.co", "a.co", ""],
  );
  alias(
    r,
    o,
    ["report_type", "reportType", "type"],
    ["organic_keywords", "backlinks"],
  );
  alias(
    r,
    o,
    ["report_date", "reportDate", "date"],
    ["2026-12-01", "2026-11-01"],
  );
  if (chance(r, 0.85)) {
    o[pick(r, ["report_data", "reportData", "data"])] = reportData(r);
  }
  alias(r, o, ["metadata", "meta"], [{ source: "ahrefs" }, "raw-meta", 3]);
  if (chance(r, 0.1)) {
    o.extra = { nested: true };
  }
  return o;
}
