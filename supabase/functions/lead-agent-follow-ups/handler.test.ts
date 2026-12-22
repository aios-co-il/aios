import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { leadWorld } from "../_shared/lead-agent/lead-db.test-fixture.ts";
import {
  ORG,
  OTHER_ORG,
} from "../_shared/lead-agent/lead-world.test-fixture.ts";
import { outside } from "../_shared/lead-agent/outside.test-fixture.ts";
import { timedOrg } from "../_shared/lead-agent/timed-world.test-fixture.ts";
import { withConsoleErrors } from "../_shared/testing/console-errors.ts";
import { createFollowUpsHandler } from "./handler.ts";

const TUESDAY = Date.parse("2026-12-22T10:00:00+02:00");
const SHABBAT = Date.parse("2026-12-26T10:00:00+02:00");

Deno.test("lead-agent-follow-ups refuses anyone but the cron", async () => {
  const { response, sends } = await call({ isServiceCaller: false });
  assertEquals([response.status, sends], [401, []]);
});

Deno.test("lead-agent-follow-ups is quiet on Shabbat", async () => {
  const { response, sends } = await call({ now: SHABBAT });
  assertEquals([await response.json(), sends], [{ quiet: true }, []]);
});

Deno.test(
  "one org's failure does not stop another, and an org without a sales agent is not run",
  async () => {
    const { result, logged } = await withConsoleErrors(() => call({}));
    const { response, sends } = result;
    assertStringIncludes(logged, `org failed ${OTHER_ORG}`);
    assertEquals(await response.json(), {
      orgs: {
        [OTHER_ORG]: "error",
        [ORG]: { reminders: 1, followUps: 0, failed: 0 },
      },
    });
    assertEquals(
      sends.map((send) => send.tenantId),
      [ORG],
    );
  },
);

/** One call against ORG with a meeting tomorrow, a broken OTHER_ORG and an org of Carmen's own. */
async function call({ isServiceCaller = true, now = TUESDAY }) {
  const org = timedOrg();
  Object.assign(org.leads[0], {
    meeting_date: "2026-12-23",
    meeting_time: "11:00",
  });
  const [step] = org.automation_flow_steps;
  org.automation_flow_steps = [
    { ...step, tenant_id: OTHER_ORG, automation_id: "auto-2" },
    step,
    { ...step, tenant_id: "org-3", configuration: {} },
  ];
  org.automations.push({ id: "auto-2", tenant_id: OTHER_ORG, active: true });
  org.tenant_integrations.push({
    ...org.tenant_integrations[0],
    tenant_id: OTHER_ORG,
  });
  // Two switch rows: the org's setting cannot be read.
  org.tenant_agent_approval_settings.push(
    { tenant_id: OTHER_ORG },
    { tenant_id: OTHER_ORG },
  );
  const net = outside();
  const handle = createFollowUpsHandler({
    isServiceCaller: () => isServiceCaller,
    createSupabase: () => leadWorld(org).db,
    fetchImpl: net.fetch,
    now: () => now,
  });
  const response = await handle(new Request("https://x", { method: "POST" }));
  return { response, sends: net.sends };
}
