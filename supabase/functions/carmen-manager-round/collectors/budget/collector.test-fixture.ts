/** An invented tenant with two Meta accounts and one Google account, and the platforms' answers. */
import { resolveManagerSettings } from "../../../_shared/manager-round/settings.ts";
import type { Json } from "../../../_shared/database.types.ts";
import type { FetchLike } from "../../../_shared/reconcile/http.ts";
import type { FindingCandidate } from "../types.ts";
import { RoundBudget } from "../../budget.ts";
import { type Call, recordingClient } from "../../tests/recording-client.ts";
import type { CollectorContext } from "../types.ts";
import type { MetaActivity } from "./meta.ts";

export const TENANT = "11111111-1111-4111-8111-111111111111";
/** Monday noon in Israel. */
export const NOW = new Date("2026-12-14T10:00:00Z");

/** A person who works in both Meta accounts, and one nobody has seen. */
export const STAFF = { actor_id: "501", actor_name: "Dana Demo" };
export const STRANGER = { actor_id: "999", actor_name: "Alex Unknown" };

/** A Meta budget change in minor units. */
export function change(
  by: { actor_id: string; actor_name: string },
  at: string,
  from: number,
  to: number,
  object = "700",
): MetaActivity {
  return {
    ...by,
    event_time: at,
    application_name: "Power Editor",
    object_id: object,
    object_name: "לידים צפון",
    extra_data: JSON.stringify({
      old_value: { currency: "ILS", old_value: from, additional_value: "" },
      new_value: {
        currency: "ILS",
        new_value: to,
        additional_value: "Per day",
      },
    }),
  };
}

/** The staff member's small changes two weeks ago, one in each Meta account. */
export const EARLIER = {
  act_1: [change(STAFF, "2026-12-01T09:00:00+0000", 10000, 11000)],
  act_2: [change(STAFF, "2026-12-01T09:05:00+0000", 10000, 11000)],
};

/** A report table row with its client. */
function report(id: string, client: string, settings: object, type?: string) {
  return {
    id,
    tenant_id: TENANT,
    client_id: client,
    integration_type: type ?? "facebook_insights",
    integration_settings: settings,
    clients: { name: `לקוח ${client}`, status: "active", agencies: null },
  };
}

export const REPORTS = [
  report("t1", "c1", { ad_account_id: "act_1" }),
  report("t2", "c2", { ad_account_id: "act_2" }),
];

export const GOOGLE_REPORT = report(
  "t3",
  "c3",
  { customer_id: "123-456-7890" },
  "google_ads",
);

export type World = {
  reports?: Array<unknown>;
  log?: Array<unknown>;
  closed?: Array<unknown>;
  /** Findings the owner dismissed as false alarms. */
  dismissed?: Array<unknown>;
  /** Activity per Meta account, or an HTTP status to fail with. */
  meta?: Record<string, Array<MetaActivity> | number>;
  /** Google's answers: change events, then campaigns. */
  google?: { changes: Array<unknown>; campaigns: Array<unknown> };
};

/** The database answers of `world`; the member is Noa Member, dana@agency.example in Google. */
export function databaseOf(world: World) {
  const rows: Record<string, (call: Call) => unknown> = {
    crm_tables: () => world.reports ?? REPORTS,
    agent_action_log: () => world.log ?? [],
    carmen_findings: (call) =>
      (call.query.get("status") === "eq.dismissed"
        ? world.dismissed
        : world.closed) ?? [],
    tenant_users: () => [{ user_id: "u1" }],
    profiles: () => [
      { email: "Dana@agency.example", full_name: "Noa  Member" },
      { email: "alex@agency.example", full_name: "Alex" },
    ],
    tenant_integrations: () => [
      {
        id: "i1",
        api_key: "test-token",
        is_active: true,
        shared_from_integration_id: null,
        settings: {},
      },
    ],
  };
  return recordingClient((call) => {
    const body = rows[call.path]?.(call) ?? [];
    return body;
  });
}

/** The platforms' answers of `world`, and the URLs asked. */
export function platformsOf(world: World): {
  fetch: FetchLike;
  urls: Array<string>;
} {
  const urls: Array<string> = [];
  function fetch(url: string, init?: RequestInit): Promise<Response> {
    urls.push(url);
    if (url.includes("googleads")) {
      const asksChanges = String(init?.body).includes("change_event");
      const results = asksChanges
        ? world.google?.changes
        : world.google?.campaigns;
      return Promise.resolve(Response.json([{ results }]));
    }
    const account = new URL(url).pathname.split("/")[2];
    const answer = world.meta?.[account] ?? [];
    return Promise.resolve(
      typeof answer === "number"
        ? Response.json(
            { error: { code: 200, message: "no" } },
            { status: 403 },
          )
        : Response.json({ data: answer }),
    );
  }
  return { fetch, urls };
}

/** A round context over `db`. */
export function contextOf(
  db: CollectorContext["db"],
  extra: Partial<CollectorContext> = {},
  rules: Json | null = null,
): CollectorContext {
  return {
    tenantId: TENANT,
    settings: resolveManagerSettings({ manager: { mode: "david_only" } }),
    loadRules: () => Promise.resolve(rules),
    now: NOW,
    since: NOW,
    watermark: null,
    budget: RoundBudget.create(60_000, 10),
    clientIds: null,
    db,
    fixtures: null,
    dryRun: false,
    ...extra,
  };
}

/** What a test compares of a finding. */
export function outline(finding: FindingCandidate) {
  const { from, to, doer } = finding.evidence;
  return [finding.client_id, finding.severity, doer, from, to];
}
