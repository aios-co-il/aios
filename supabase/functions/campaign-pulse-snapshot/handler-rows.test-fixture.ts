// The seeded rows behind handler-world.test-fixture.ts's clients: report
// tables, records, alerts, people and integrations.
/* eslint-disable @typescript-eslint/no-explicit-any */

/** Report tables, records, alerts, people and integrations for the clients. */
export function moreRows(
  r: () => number,
  pick: <T>(l: Array<T>) => T,
  clients: Array<any>,
) {
  const crm_tables = clients.flatMap((c, i) =>
    r() < 0.7
      ? [
          {
            id: `t${i + 1}`,
            client_id: c.id,
            name: `Table ${i + 1}`,
            integration_type: pick([
              "facebook_insights",
              "google_ads",
              "facebook_ecommerce",
            ]),
            category: "campaigns",
            campaign_active: r() < 0.8,
            last_sync_at: "2026-12-09T06:00:00Z",
            integration_settings: {
              ad_account_id: `act_${i + 1}`,
              campaign_type: pick([undefined, "leads", "ecommerce"]),
            },
          },
        ]
      : [],
  );
  const crm_records = crm_tables.flatMap((t) =>
    Array.from({ length: Math.floor(r() * 12) }, (_, n) => ({
      id: `${t.id}-r${n}`,
      table_id: t.id,
      data: {
        date: `2026-12-0${1 + Math.floor(r() * 9)}`,
        campaign_name: pick(["A", "B"]),
        campaign_id: pick(["cmp-A", "cmp-B"]),
        spend: Math.round(r() * 30000) / 100,
        leads: pick([0, 1, 3]),
        purchases: pick([0, 2]),
        purchase_value: Math.round(r() * 50000) / 100,
      },
    })),
  );
  const campaigners = [
    {
      id: "p1",
      tenant_id: "org1",
      full_name: "Dana",
      phone: pick([null, "972500000002"]),
      active: true,
    },
    {
      id: "p2",
      tenant_id: "org2",
      full_name: "Noa",
      phone: "972500000003",
      active: true,
    },
  ];
  return {
    crm_tables,
    crm_records,
    campaign_alerts: clients
      .filter(() => r() < 0.2)
      .map((c) => ({
        client_id: c.id,
        tenant_id: c.tenant_id,
        ad_account_id: "act_1",
        campaign_id: "cmp-A",
        campaign_name: "A",
        alert_type: pick(["campaign_stopped", "budget_exhausted"]),
        severity: "critical",
        resolved_at: null,
      })),
    client_team: clients
      .filter(() => r() < 0.6)
      .map((c) => ({ client_id: c.id, campaigner_id: pick(["p1", "p2"]) })),
    campaigners,
    user_roles: r() < 0.5 ? [{ user_id: "u2", role: "team_manager" }] : [],
    profiles: [
      {
        id: "u2",
        full_name: "Manager",
        campaigner_id: "p2",
        campaigners: { phone: "972500000004" },
      },
    ],
    user_managed_agencies: [{ user_id: "u2", agency_id: "a1" }],
    tenant_integrations:
      r() < 0.5
        ? [
            {
              id: "i1",
              tenant_id: "org1",
              integration_type: "facebook",
              is_active: true,
              api_key: "meta-token",
              shared_from_integration_id: null,
            },
          ]
        : [],
    carmen_report_recipients:
      r() < 0.5
        ? [
            {
              tenant_id: "org1",
              user_id: pick(["u1", "u3", null]),
              phone: "0527654321",
              label: "Ops",
            },
          ]
        : [],
  };
}
