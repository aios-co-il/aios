// Seeded cron-sync-facebook-leads runs: integrations with mapped forms (own or
// shared token, webhook delivery fresh or stale, notification-only forms,
// tags, field mappings) and flow trigger steps for forms no integration maps.

import { mapping, type Row } from "./sync-leads.test-fixture.ts";

export type Scenario = {
  seed: number;
  integrationsFail: boolean;
  integrations: Array<Row & { id: string }>;
  /** Shared sources and flow-referenced integrations outside the list. */
  extraIntegrations: Array<Row & { id: string }>;
  flowSteps: Array<Row & { automation_id: string }>;
  method: string;
};

/** The fixed "now" of every run (2026-12-11T12:00:00Z). */
export const NOW = 1_765_454_400_000;

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

function integration(rnd: () => number, i: number): Row & { id: string } {
  const forms: Record<string, Row> = {};
  const n = Math.floor(rnd() * 4);
  for (let f = 0; f < n; f++) {
    const formId = `F${i}${f}`;
    forms[formId] = mapping(rnd, formId);
  }
  const settings: Row = rnd() < 0.1 ? {} : { form_mappings: forms };
  const d = rnd();
  if (d < 0.3) {
    settings.delivery_mode = "webhook";
    const w = rnd();
    if (w < 0.5) {
      settings.last_webhook_at = new Date(NOW - 5 * 60 * 1000).toISOString();
    } else if (w < 0.8) {
      settings.last_webhook_at = new Date(NOW - 60 * 60 * 1000).toISOString();
    }
  }
  const t = rnd();
  return {
    id: `I${i}`,
    tenant_id: `T${i % 2}`,
    settings: rnd() < 0.05 ? null : settings,
    api_key: t < 0.6 ? `tok${i}` : null,
    shared_from_integration_id: t >= 0.6 && t < 0.9 ? "SRC" : null,
    last_sync_at: rnd() < 0.5 ? "2026-12-10T08:00:00Z" : null,
  };
}

function flowStep(
  rnd: () => number,
  i: number,
  covered: Array<string>,
): Row & {
  automation_id: string;
} {
  const config: Row = {
    facebook_form_id: rnd() < 0.3 && covered.length ? covered[0] : `FF${i}`,
    facebook_integration_id:
      rnd() < 0.85 ? (rnd() < 0.5 ? "I0" : "FLOWINT") : null,
  };
  if (rnd() < 0.5) {
    config.client_id = "C1";
  }
  if (rnd() < 0.4) {
    config.sync_since_date = "2026-12-05";
  }
  if (rnd() < 0.7) {
    config.facebook_form_fields = [
      { key: "full_name", label: "Full name", type: "FULL_NAME" },
      { key: "phone_number", label: "Phone", type: "PHONE" },
      { key: "q1", label: "טלפון נייד", type: "CUSTOM" },
      { key: "שם מלא", label: "שם מלא", type: "CUSTOM" },
      { key: "x", label: "כתובת אימייל", type: "CUSTOM" },
      { key: "email", label: "Email", type: "EMAIL" },
    ].filter(() => rnd() < 0.7);
  }
  return {
    automation_id: `A${i % 3}`,
    tenant_id: `T${i % 2}`,
    configuration: config,
  };
}

export function scenario(seed: number): Scenario {
  const rnd = seeded(seed);
  rnd();
  const integrations = Array.from({ length: Math.floor(rnd() * 4) }, (_, i) =>
    integration(rnd, i),
  );
  const covered = integrations.flatMap((row) =>
    Object.keys(
      ((row.settings as Row | null)?.form_mappings as Row | undefined) ?? {},
    ),
  );
  const flowSteps = Array.from({ length: Math.floor(rnd() * 4) }, (_, i) =>
    flowStep(rnd, i, covered),
  );
  const extraIntegrations = [
    { id: "SRC", api_key: rnd() < 0.7 ? "srctok" : null },
    {
      id: "FLOWINT",
      api_key: rnd() < 0.5 ? "flowtok" : null,
      shared_from_integration_id: rnd() < 0.6 ? "SRC" : null,
      last_sync_at: rnd() < 0.4 ? "2026-12-09T08:00:00Z" : null,
    },
  ];
  return {
    seed,
    integrationsFail: rnd() < 0.04,
    integrations,
    extraIntegrations,
    flowSteps,
    method: rnd() < 0.03 ? "OPTIONS" : "POST",
  };
}
