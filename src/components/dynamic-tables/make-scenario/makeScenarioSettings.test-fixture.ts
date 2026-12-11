/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows and Supabase answers */

/** One characterization case: the table, Make.com answers and failures. */
export interface MakeCase {
  table: any;
  makeRow: any;
  scenarios: Array<{ id: number; name: string }>;
  saveError?: boolean;
  runError?: boolean;
  fetchStatus?: number;
}

/** The current case and the calls recorded per channel. */
export const mk: { c: MakeCase | null; log: Record<string, Array<string>> } = {
  c: null,
  log: {},
};

/** Records one call on a channel. */
export function rec(ch: string, v: unknown) {
  (mk.log[ch] ||= []).push(JSON.stringify(v ?? null));
}

/** A fake PostgREST builder for tenant_integrations and crm_tables. */
export function makeBuilder(table: string) {
  const ops: Array<any> = [];
  const b: any = {};
  for (const m of ["select", "eq", "update", "maybeSingle"]) {
    b[m] = (...args: Array<any>) => {
      ops.push([m, ...args]);
      return b;
    };
  }
  b.then = (res: any, rej: any) => {
    rec("db:" + table, ops);
    const out =
      table === "tenant_integrations"
        ? { data: mk.c?.makeRow ?? null, error: null }
        : { error: mk.c?.saveError ? { message: "save fail" } : null };
    return Promise.resolve(out).then(res, rej);
  };
  return b;
}

/** The fake make_settings_status rpc: the case's Make row without its token. */
export async function fakeRpc(name: string, args: unknown) {
  rec("rpc:" + name, args);
  const { api_token, ...settings } = mk.c?.makeRow?.settings ?? {};
  const data = mk.c?.makeRow ? { has_token: !!api_token, settings } : null;
  return { data, error: null };
}

/** The fake make-api edge function. */
export async function invokeMakeApi(name: string, opts: any) {
  rec("invoke:" + name, opts?.body);
  if (opts?.body?.action === "list_scenarios") {
    return { data: { scenarios: mk.c?.scenarios ?? [] }, error: null };
  }
  return mk.c?.runError
    ? { data: null, error: { message: "run fail" } }
    : { data: { ok: 1 }, error: null };
}

/** A recording fetch for the scenario webhook. */
export async function fakeFetch(url: string, init: unknown) {
  rec("fetch", [url, init]);
  const status = mk.c?.fetchStatus ?? 200;
  return {
    ok: status < 300,
    status,
    text: async () => "boom",
    json: async () => ({ accepted: true }),
  };
}

const API = { settings: { api_token: "tok", team_id: "9" } };
const SCENARIOS = [
  { id: 11, name: "Ads Sync" },
  { id: 12, name: "Leads" },
];

/** A table with the given integration settings. */
function table(settings: any) {
  return {
    id: "tb1",
    name: "T",
    tenant_id: "t1",
    integration_settings: settings,
  };
}

/** The characterization cases and the steps each one takes. */
export const MAKE_CASES: Array<{
  name: string;
  c: MakeCase;
  steps: Array<string>;
}> = [
  {
    name: "no table",
    c: { table: null, makeRow: null, scenarios: [] },
    steps: [],
  },
  {
    name: "pick scenario and save",
    c: { table: table({ extra: 1 }), makeRow: API, scenarios: SCENARIOS },
    steps: ["openPicker", "searchLeads", "pickLeads", "save"],
  },
  {
    name: "save fails",
    c: { table: table({}), makeRow: null, scenarios: [], saveError: true },
    steps: ["typeScenario", "save"],
  },
  {
    name: "webhook sync",
    c: {
      table: table({
        make_webhook_url: "https://hook.eu1.make.com/a",
        default_sync_range: "last_7_days",
        last_sync_at: "2026-12-01T10:00:00Z",
      }),
      makeRow: API,
      scenarios: SCENARIOS,
    },
    steps: ["sync"],
  },
  {
    name: "webhook sync fails",
    c: {
      table: table({ make_webhook_url: "https://hook.eu1.make.com/a" }),
      makeRow: null,
      scenarios: [],
      fetchStatus: 500,
    },
    steps: ["sync"],
  },
  {
    name: "custom range blocks sync",
    c: {
      table: table({
        make_webhook_url: "https://hook.eu1.make.com/a",
        default_sync_range: "custom",
        sync_schedule: "hourly",
      }),
      makeRow: null,
      scenarios: [],
    },
    steps: ["sync"],
  },
  {
    name: "run scenario fails",
    c: {
      table: table({ make_scenario_id: "11", customer_id: "1-2" }),
      makeRow: API,
      scenarios: SCENARIOS,
      runError: true,
    },
    steps: ["run", "copy", "tableSync"],
  },
  {
    name: "run scenario",
    c: {
      table: table({ make_scenario_id: "77", make_connection_name: "Conn" }),
      makeRow: { settings: { api_token: "tok", team_id: "9", region: "us1" } },
      scenarios: [],
    },
    steps: ["run"],
  },
];
