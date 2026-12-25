import { assertEquals, assertMatch, assertNotEquals } from "jsr:@std/assert@1";
import {
  deliveryDestination,
  normalizeAgentTaskTitle,
  type RecurringSlot,
  recurringDedupeKey,
  rowDedupeKey,
} from "./agent-task-dedupe-key.ts";
import { scheduledIsraelLabel } from "./create-agent-task-result.ts";

const SLOT: RecurringSlot = {
  agentId: "8cdb9373-a370-4ae4-8e90-b5a7c35ab492",
  createdBy: "ac7b2493-dcfa-47d8-80cc-b3900a406c46",
  cronExpression: "30 7 * * *",
  timezone: "Asia/Jerusalem",
  result: null,
  title: "תזכורת יומית: לבדוק את ה-Family Link של מיכאל",
};

Deno.test(
  "normalizeAgentTaskTitle strips only the daily-reminder prefixes",
  () => {
    assertEquals(
      normalizeAgentTaskTitle("תזכורת יומית: לבדוק את ה-Family Link של מיכאל"),
      "לבדוק את ה family link של מיכאל",
    );
    assertEquals(
      normalizeAgentTaskTitle("Daily reminder: check Michael's Family Link"),
      "check michael s family link",
    );
    assertEquals(
      normalizeAgentTaskTitle("Daily Michael Family Link check"),
      "daily michael family link check",
    );
  },
);

Deno.test(
  "deliveryDestination separates private, group and own-Claude chats",
  () => {
    assertEquals(
      deliveryDestination({
        notify: { surface: "own_claude", chat_id: "972500000000@c.us" },
      }),
      "own_claude:972500000000@c.us",
    );
    assertEquals(deliveryDestination(null), "");
    assertEquals(
      deliveryDestination({ reminder_delivery: { message: "x" } }),
      "",
    );
    assertEquals(
      deliveryDestination({ notify: { chat_id: "972500000000@c.us" } }),
      "972500000000@c.us",
    );
    assertEquals(
      deliveryDestination({ notify: { chat_id: " 120363@g.us " } }),
      "120363@g.us",
    );
  },
);

Deno.test(
  "recurringDedupeKey ignores the reminder prefix and punctuation",
  async () => {
    const key = await recurringDedupeKey(SLOT);
    assertMatch(key, /^[0-9a-f]{64}$/);
    assertEquals(
      await recurringDedupeKey({
        ...SLOT,
        title: "לבדוק את ה Family Link של מיכאל!",
      }),
      key,
    );
  },
);

Deno.test(
  "recurringDedupeKey differs per requester, agent, time and destination",
  async () => {
    const key = await recurringDedupeKey(SLOT);
    for (const change of [
      { createdBy: "22222222-2222-4222-8222-222222222222" },
      { createdBy: null },
      { agentId: "33333333-3333-4333-8333-333333333333" },
      { cronExpression: "0 8 * * *" },
      { timezone: "UTC" },
      { result: { notify: { chat_id: "120363@g.us" } } },
      { title: "לשלם חשבון חשמל" },
    ] satisfies Array<Partial<RecurringSlot>>) {
      assertNotEquals(
        await recurringDedupeKey({ ...SLOT, ...change }),
        key,
        JSON.stringify(change),
      );
    }
  },
);

Deno.test(
  "rowDedupeKey hashes a stored row like the slot it was created from",
  async () => {
    const row = {
      agent_id: SLOT.agentId,
      created_by: SLOT.createdBy,
      schedule_type: "recurring",
      cron_expression: ` ${SLOT.cronExpression} `,
      timezone: SLOT.timezone,
      result: null,
      title: SLOT.title,
    };
    assertEquals(await rowDedupeKey(row), await recurringDedupeKey(SLOT));
    assertEquals(await rowDedupeKey({ ...row, schedule_type: "once" }), null);
  },
);

// CI runs this file under the default TZ; run it with TZ=UTC and
// TZ=Asia/Jerusalem as well: the label must not follow the process zone.
Deno.test(
  "scheduledIsraelLabel shows Israel wall-clock time in summer and winter",
  () => {
    assertMatch(scheduledIsraelLabel("2099-06-20T04:30:00Z") ?? "", /07:30/);
    assertMatch(scheduledIsraelLabel("2099-01-02T05:30:00Z") ?? "", /07:30/);
    assertEquals(scheduledIsraelLabel(null), null);
  },
);
