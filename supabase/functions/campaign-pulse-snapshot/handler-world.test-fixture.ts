// The seeded worlds for handler.characterization.test.ts: one request to the
// served handler and the rows, RPC answers and failures its database holds.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { AUTHS, bodyOf, seeded } from "./handler-request.test-fixture.ts";
import { moreRows } from "./handler-rows.test-fixture.ts";

/** One request and the database it meets. */
export type HandlerWorld = {
  method: string;
  auth: string | null;
  rawBody: string;
  tables: Record<string, Array<Record<string, unknown>>>;
  rpc: Record<string, unknown>;
  /** Table or `rpc/<name>` answered with a PostgREST error. */
  fail: Array<string>;
};

/** The world for one seed. */
export function handlerWorld(seed: number): HandlerWorld {
  const r = seeded(seed);
  /** One item of `l`, by the seed. */
  function pick<T>(l: Array<T>): T {
    return l[Math.floor(r() * l.length)];
  }

  const tenants = ["org1", "org2"].slice(0, 1 + Math.floor(r() * 2));
  const settings = tenants.map((tenant_id) => ({
    tenant_id,
    campaign_pulse_enabled: r() < 0.8,
    campaign_pulse_last_sent_at: null,
    campaign_pulse_deliver_to_campaigners: r() < 0.6,
    campaign_pulse_deliver_to_team_managers: r() < 0.5,
    campaign_pulse_preview_phone: pick([null, "972500000009"]),
    pulse_alert_rules: pick([
      null,
      { instant_wa_enabled: true },
      { instant_wa_enabled: false, manager: { cost: { cpl_max: 50 } } },
    ]),
  }));
  const agencies = tenants.map((tenant_id, i) => ({
    id: `a${i + 1}`,
    tenant_id,
  }));
  const clients: Array<any> = [];
  for (const agency of agencies) {
    for (let n = Math.floor(r() * 4); n > 0; n--) {
      const id = `c${clients.length + 1}`;
      clients.push({
        id,
        name: `Client ${id}`,
        tenant_id: agency.tenant_id,
        agency_id: agency.id,
        status: pick(["active", "active", "onboarding"]),
        is_ecommerce: r() < 0.3,
        services: pick([
          [],
          ["ppc_meta"],
          ["ppc_google"],
          ["ppc_meta", "ppc_google"],
        ]),
        pulse_no_results_days: pick([null, 3]),
        agencies: { name: `Agency ${agency.id}` },
      });
    }
  }
  const tables = moreRows(r, pick, clients);
  return {
    method: r() < 0.05 ? "OPTIONS" : "POST",
    auth: r() < 0.7 ? "Bearer service-key" : pick(AUTHS),
    rawBody: r() < 0.08 ? "not json" : JSON.stringify(bodyOf(r, pick)),
    tables: {
      tenant_heartbeat_settings: settings,
      agencies,
      agency_tenant_access:
        r() < 0.3
          ? [
              {
                agency_id: "a9",
                source_tenant_id: "org9",
                accessing_tenant_id: "org1",
              },
            ]
          : [],
      clients,
      tenants: tenants.map((id) => ({
        id,
        slug: `${id}-slug`,
        name: `Org ${id}`,
      })),
      ...tables,
    },
    rpc: {
      claim_campaign_pulse_delivery: r() < 0.7,
      claim_instant_pulse_alerts_run: r() < 0.7,
      claude_notify_david: { queued: r() < 0.8 },
      get_latest_client_call_updates: clients
        .filter(() => r() < 0.4)
        .map((c) => ({
          client_id: c.id,
          last_client_call_at: "2026-12-01T08:00:00Z",
          last_client_call_by: "u1",
        })),
      carmen_report_staff:
        r() < 0.7
          ? [
              {
                user_id: "u1",
                full_name: "Boss",
                phone: r() < 0.9 ? "0501234567" : null,
                is_owner: true,
              },
            ]
          : [],
      carmen_report_client_phones: [],
      pulse_open_integration_disconnects:
        r() < 0.3
          ? [
              {
                integration_id: "i1",
                integration_type: "facebook",
                disconnected_at: "2026-12-09T10:00:00Z",
              },
            ]
          : [],
    },
    fail: [
      "tenant_heartbeat_settings",
      "agencies",
      "clients",
      "crm_tables",
      "campaign_pulse_snapshots",
      "campaign_alerts",
      "rpc/get_latest_client_call_updates",
      "rpc/claim_campaign_pulse_delivery",
      "rpc/claude_notify_david",
      "crm_records",
    ].filter(() => r() < 0.04),
  };
}
