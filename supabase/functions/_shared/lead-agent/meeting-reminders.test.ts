import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { withConsoleErrors } from "../testing/console-errors.ts";
import type { Row } from "../testing/fake-supabase-rows.ts";
import { queueLeadMessage } from "./approval.ts";
import { sendApprovedMessage } from "./approved-message.ts";
import { findLeadAutomations } from "./automation.ts";
import { loadLead } from "./lead.ts";
import { leadWorld } from "./lead-db.test-fixture.ts";
import { LEAD, ORG, OTHER_ORG, PHONE } from "./lead-world.test-fixture.ts";
import { outside } from "./outside.test-fixture.ts";
import { run, timedOrg } from "./timed-world.test-fixture.ts";

/** Tuesday 22.12.2026, 10:00 in Israel. */
const TUESDAY = Date.parse("2026-12-22T10:00:00+02:00");
const TEXT = "היי דנה, פגישה מחר, יום רביעי 23.12 בשעה 11:00";

Deno.test("a lead is reminded once the day before the meeting", async () => {
  const org = meetingOrg();
  const both = await Promise.all([run(org, TUESDAY), run(org, TUESDAY)]);
  assertEquals(
    both.flatMap((one) => one.texts),
    [TEXT],
  );
  assertEquals((await run(org, TUESDAY)).sends, []);
});

Deno.test("a meeting that moved is reminded of again", async () => {
  const org = meetingOrg({ agent_meeting_reminder_for: "2026-12-20" });
  assertEquals((await run(org, TUESDAY)).texts, [TEXT]);
});

Deno.test(
  "a meeting that moves in the middle of a run is not reminded of",
  async () => {
    const org = meetingOrg();
    function beforeClaim() {
      org.leads[0].meeting_date = "2026-12-30";
    }
    const { sends } = await run(org, TUESDAY, undefined, { beforeClaim });
    assertEquals(sends, []);
    assertEquals(org.leads[0].agent_meeting_reminder_for, null);
  },
);

Deno.test(
  "a draft that cannot be queued frees only its own reminder mark",
  async () => {
    for (const [meanwhile, left] of [
      [null, null],
      ["2026-12-30", "2026-12-30"],
    ]) {
      const org = meetingOrg();
      org.tenant_agent_approval_settings = [];
      let updates = 0;
      const hooks = {
        failing: ["agent_approval_queue"],
        // The second UPDATE is the release; another run reminded of a new date just before it.
        beforeClaim() {
          if (++updates === 2 && meanwhile) {
            org.leads[0].agent_meeting_reminder_for = meanwhile;
          }
        },
      };
      await withConsoleErrors(() =>
        assertRejects(() => run(org, TUESDAY, undefined, hooks)),
      );
      assertEquals(org.leads[0].agent_meeting_reminder_for, left);
    }
  },
);

Deno.test("no reminder", async (t) => {
  const cases: Array<[string, Row]> = [
    ["two days before", { meeting_date: "2026-12-24" }],
    ["to another org's lead", { tenant_id: OTHER_ORG }],
    ["to an archived lead", { archived_at: "2026-12-01" }],
    ["to a not relevant lead", { response_status: "not_relevant" }],
    ["right after booking", { meeting_set_date: "2026-12-22T09:00:00+02:00" }],
  ];
  for (const [name, change] of cases) {
    await t.step(name, async () => {
      assertEquals((await run(meetingOrg(change), TUESDAY)).sends, []);
    });
  }
});

Deno.test("a card without the hour gets no half-empty reminder", async () => {
  const org = meetingOrg({ meeting_time: null });
  assertEquals((await run(org, TUESDAY)).sends, []);
  await run(org, TUESDAY);
  assertEquals(
    org.automation_logs.map((row) => row.error_message),
    ["חסר בכרטיס הליד: שעת פגישה"],
  );
});

Deno.test("a reminder and an answer wait side by side", async () => {
  const org = meetingOrg();
  org.tenant_agent_approval_settings = [];
  await queueReply(org, "תשובה 1");
  await run(org, TUESDAY);
  await queueReply(org, "תשובה 2");
  assertEquals(
    org.agent_approval_queue.map((row) => [row.description, row.status]),
    [
      ["תשובה 1", "expired"],
      [TEXT, "pending"],
      ["תשובה 2", "pending"],
    ],
  );
  assertEquals(
    org.agent_approval_queue[1].expires_at,
    "2026-12-22T21:59:59.999Z",
  );
});

Deno.test(
  "an approved reminder is refused once the meeting moved",
  async () => {
    const org = meetingOrg();
    org.tenant_agent_approval_settings = [];
    await run(org, TUESDAY);
    const draft = JSON.parse(
      JSON.stringify(org.agent_approval_queue[0].tool_input),
    );
    const { db } = leadWorld(org);
    const net = outside();
    function approve() {
      return sendApprovedMessage(db, ORG, draft, net.fetch, TUESDAY);
    }
    for (const change of [
      { meeting_time: "12:00" },
      { meeting_location: "תל אביב" },
    ]) {
      const before = { ...org.leads[0] };
      Object.assign(org.leads[0], change);
      const refused = { sent: false, error: "meeting_changed" };
      assertEquals(await approve(), refused);
      Object.assign(org.leads[0], before);
    }
    await approve();
    assertEquals(
      net.sends.map((send) => send.message),
      [TEXT],
    );
  },
);

/** timedOrg, whose lead has a meeting tomorrow at 11:00. */
function meetingOrg(change: Row = {}): Record<string, Array<Row>> {
  const org = timedOrg();
  Object.assign(org.leads[0], {
    meeting_date: "2026-12-23",
    meeting_time: "11:00",
    ...change,
  });
  return org;
}

async function queueReply(org: Record<string, Array<Row>>, message: string) {
  const { db } = leadWorld(org);
  const [automation] = await findLeadAutomations(db, ORG);
  const lead = await loadLead(db, ORG, LEAD);
  if (!lead) {
    throw new Error("no lead");
  }
  const draft = { db, tenantId: ORG, automation, lead, phone: PHONE, message };
  await queueLeadMessage("reply", draft, TUESDAY);
}
