import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import {
  executorClient,
  MANAGER_SCOPE,
} from "./executor-client.test-fixture.ts";
import {
  callsTo,
  NOW,
  RING,
  ringClient,
  TASK,
  USER,
} from "./phone-rings.test-fixture.ts";
import { saveRing } from "./phone-ring-rows.ts";
import { executeRingPhoneReminder } from "./ring-phone-reminder.ts";

Deno.test(
  "a ring at a set time is saved for the caller, in their org",
  async () => {
    const fixture = ringClient({
      ring: { text: "להתקשר לאמא", rings_at: "2027-01-04T16:00:00+00:00" },
    });
    const result = await executeRingPhoneReminder(
      {
        text: "להתקשר לאמא",
        ring_at: "2027-01-04T16:00:00Z",
        sound: "irish_dance",
      },
      fixture.context,
      NOW,
    );
    assert("success" in result);
    assertStringIncludes(result.rings_at_israel, "18:00");
    assertEquals(result.sound, "ריקוד אירי");
    assertEquals(result.notes, []);
    const saved = callsTo(fixture, "phone_reminders").at(-1);
    assertEquals(saved?.body, {
      text: "להתקשר לאמא",
      task_id: null,
      ring_at: "2027-01-04T16:00:00.000Z",
      minutes_before: 0,
      sound: "irish_dance",
      tenant_id: "t1",
      user_id: USER,
    });
  },
);

Deno.test(
  "a task's ring is found by title among the member's own tasks, and follows it",
  async () => {
    const fixture = ringClient({
      tasks: [
        {
          id: TASK,
          title: "דוח לאקו",
          due_date: "2027-01-05",
          due_time: "10:00",
          self_reminder_at: null,
        },
      ],
      ring: {
        text: "דוח לאקו",
        task_id: TASK,
        rings_at: "2027-01-05T07:30:00+00:00",
      },
    });
    const result = await executeRingPhoneReminder(
      { task: "דוח", minutes_before: 30, sound: "irish_dance" },
      fixture.context,
      NOW,
    );
    assert("success" in result && result.for_task);
    const query = new URL(callsTo(fixture, "tasks")[0].url).searchParams;
    assertEquals(query.get("tenant_id"), "eq.t1");
    assertEquals(
      query.get("or"),
      `(created_by.eq.${USER},campaigner_id.eq.camp1)`,
    );
    const body = callsTo(fixture, "phone_reminders").at(-1)?.body as Record<
      string,
      unknown
    >;
    assertEquals(
      [body.task_id, body.ring_at, body.minutes_before],
      [TASK, null, 30],
    );
  },
);

Deno.test("a manager finds any task of the org", async () => {
  const fixture = ringClient({}, { ...MANAGER_SCOPE, actorUserId: USER });
  await executeRingPhoneReminder({ task: "דוח" }, fixture.context, NOW);
  const query = new URL(callsTo(fixture, "tasks")[0].url).searchParams;
  assertEquals(query.get("or"), null);
  assertEquals(query.get("tenant_id"), "eq.t1");
});

Deno.test("nothing is saved when the ring can't be set", async (t) => {
  const timeless = {
    id: TASK,
    title: "דוח",
    due_date: "2027-01-05",
    due_time: null,
    self_reminder_at: null,
  };
  const cases: Array<
    [string, Record<string, unknown>, Parameters<typeof ringClient>, string]
  > = [
    [
      "no app on a phone",
      { text: "א", ring_at: "2027-01-04T16:00:00Z" },
      [{ phones: [] }],
      "בגרסה האחרונה",
    ],
    [
      "an unknown caller",
      { text: "א", ring_at: "2027-01-04T16:00:00Z" },
      [{}, {}],
      "לא זוהה",
    ],
    [
      "a time that passed",
      { text: "א", ring_at: "2027-01-04T07:00:00Z" },
      [{}],
      "כבר עבר",
    ],
    [
      "a date that doesn't exist",
      { text: "א", ring_at: "2027-02-30T16:00:00Z" },
      [{}],
      "ISO UTC",
    ],
    [
      "an offset that doesn't exist",
      { text: "א", ring_at: "2027-02-28T16:00:00+99:99" },
      [{}],
      "ISO UTC",
    ],
    ["no time", { text: "א" }, [{}], "חסרה שעה"],
    [
      "a task without a time",
      { task: "דוח" },
      [{ tasks: [timeless] }],
      "אין שעה",
    ],
    [
      "two matching tasks",
      { task: "דו" },
      [{ tasks: [timeless, { ...timeless, id: RING, title: "דוח ב" }] }],
      "כמה משימות",
    ],
    [
      "an unknown sound",
      { text: "א", ring_at: "2027-01-04T16:00:00Z", sound: "drums" },
      [{}],
      "לא נשמר",
    ],
    [
      "minutes before a set time",
      { text: "א", ring_at: "2027-01-04T16:00:00Z", minutes_before: 5 },
      [{}],
      "minutes_before",
    ],
  ];
  for (const [name, args, answer, reason] of cases) {
    await t.step(name, async () => {
      const fixture = ringClient(...answer);
      const result = await executeRingPhoneReminder(args, fixture.context, NOW);
      assert("error" in result);
      assertStringIncludes(String(result.error), reason);
      assertEquals(callsTo(fixture, "phone_reminders"), []);
    });
  }
});

Deno.test(
  "asking again for the same ring changes it instead of adding one",
  async () => {
    const fixture = ringClient({
      updated: [{ id: RING }],
      ring: { text: "א", rings_at: "2027-01-04T16:00:00+00:00" },
    });
    await executeRingPhoneReminder(
      { text: "א", ring_at: "2027-01-04T16:00:00Z", sound: "harp" },
      fixture.context,
      NOW,
    );
    const calls = callsTo(fixture, "phone_reminders");
    assertEquals(
      calls.map((call) => call.method),
      ["PATCH"],
    );
    assertEquals((calls[0].body as { sound: string }).sound, "harp");
    const query = new URL(calls[0].url).searchParams;
    assertEquals(
      [query.get("user_id"), query.get("tenant_id")],
      [`eq.${USER}`, "eq.t1"],
    );
  },
);

Deno.test(
  "a ring whose task time already passed is taken back, not confirmed",
  async () => {
    const fixture = ringClient({
      tasks: [
        {
          id: TASK,
          title: "דוח",
          due_date: "2027-01-04",
          due_time: "10:10",
          self_reminder_at: null,
        },
      ],
      ring: {
        text: "דוח",
        task_id: TASK,
        rings_at: "2027-01-04T07:40:00+00:00",
      },
    });
    const result = await executeRingPhoneReminder(
      { task: "דוח", minutes_before: 30 },
      fixture.context,
      NOW,
    );
    assert("error" in result);
    const last = callsTo(fixture, "phone_reminders").at(-1);
    assert((last?.body as Record<string, unknown>).cancelled_at);
  },
);

Deno.test("losing to the same ask made at once updates its ring", async () => {
  let updates = 0;
  const fixture = executorClient((request: Request) => {
    if (request.method === "POST") {
      return Response.json({ code: "23505", message: "dup" }, { status: 409 });
    }
    updates += 1;
    return updates === 1 ? [] : [{ id: RING }];
  });
  const ring = {
    text: "א",
    task_id: null,
    ring_at: "2027-01-04T16:00:00.000Z",
    minutes_before: 0,
    sound: null,
  };
  assertEquals(await saveRing(ring, fixture.context, USER), RING);
});
