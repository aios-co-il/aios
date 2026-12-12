import { pick, rng } from "../testing/seeded.ts";

const KEYS = [
  "campaign_type",
  "currency",
  "default_report_mode",
  "use_woo_google_attribution",
  "shared_tabs",
  "sharedTabs",
  "targetDomain",
  "linkedGscLangFilter",
  "manual_roi",
  "pulse_campaign_goals",
  "operational_campaign_states",
  "webhook_secret",
  "last_sync_outcome",
  "labels",
];

/** A seeded value of some shape the stored settings could hold. */
function value(r: () => number, depth: number): unknown {
  const kinds = [
    null,
    undefined,
    true,
    false,
    0,
    1,
    2,
    -3.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    "true",
    "false",
    "ILS",
    "leads",
    "x".repeat(32),
    "x".repeat(33),
    "y".repeat(256),
    "y".repeat(257),
    "object",
    "array",
    "date",
  ];
  const kind = pick(r, depth > 2 ? kinds.slice(0, 18) : kinds);
  if (kind === "object") {
    const out: Record<string, unknown> = {};
    const count = Math.floor(r() * 4);
    for (let i = 0; i < count; i++) {
      const key = pick(r, [
        "closures",
        "revenue",
        "tab",
        "c1",
        "status",
        "k".repeat(257),
      ]);
      out[key] = value(r, depth + 1);
    }
    return out;
  }
  if (kind === "array") {
    return [value(r, depth + 1)];
  }
  if (kind === "date") {
    return new Date(0);
  }
  return kind;
}

/** Seeded stored settings, or something that is not a settings object. */
export function settingsCase(seed: number): unknown {
  const r = rng(seed);
  if (r() < 0.05) {
    return value(r, 3);
  }
  const out: Record<string, unknown> = {};
  for (const key of KEYS) {
    if (r() < 0.5) {
      out[key] = value(r, 0);
    }
  }
  return out;
}
