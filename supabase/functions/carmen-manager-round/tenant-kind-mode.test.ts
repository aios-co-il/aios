import { assertEquals } from "jsr:@std/assert@1";
import { RoundBudget } from "./budget.ts";
import { selfTestCollector } from "./collectors/self-test.ts";
import { runTenant } from "./tenant-run.ts";
import { deps } from "./tests/fakes.ts";
import {
  finding,
  rules,
  TENANT,
  type World,
  world,
} from "./tests/fake-world.ts";

const owner = {
  user_id: "owner",
  name: "דוד",
  phone: "0503333333",
  roles: ["owner"],
  managed_agency_ids: [],
};

/** A round that records everything and sends budget changes only. */
const rollout = {
  mode: "observe",
  kinds: {
    budget_change: {
      mode: "david_only",
      notify_since: "2026-10-01T00:00:00Z",
    },
  },
};

/** One round of the tenant in this rollout. */
function run(w: World) {
  const tenant = {
    tenant_id: TENANT,
    pulse_alert_rules: rules(rollout),
    last_run_at: null,
  };
  w.tenants = [tenant];
  return runTenant(deps(w, [selfTestCollector]), tenant, {
    roundId: "r1",
    budget: RoundBudget.create(60_000, 10),
    sendBudget: RoundBudget.create(140_000, 0),
    request: {
      tenantId: null,
      clientId: null,
      collectorIds: null,
      dryRun: false,
      fixtures: null,
      now: null,
    },
  });
}

Deno.test(
  "one sending kind: its alert goes out, no morning brief",
  async () => {
    const change = finding({
      kind: "budget_change",
      severity: "critical",
      source_event_at: "2026-11-01T05:00:00Z",
    });
    const w = world({
      now: new Date("2026-11-01T06:07:00Z"),
      staff: [owner],
      findings: [change],
    });
    const early = await run(w);
    assertEquals([early.brief, w.sent.length], [null, 0]);
    w.now = new Date("2026-11-01T07:15:00Z");
    await run(w);
    assertEquals(w.sent.length, 1);
  },
);
