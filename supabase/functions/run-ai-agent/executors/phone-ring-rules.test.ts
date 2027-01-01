import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { executeCancelPhoneRing } from "./cancel-phone-ring.ts";
import { executorClient } from "./executor-client.test-fixture.ts";
import { executeListPhoneRings } from "./list-phone-rings.ts";
import {
  MEMBER,
  NOW,
  PHONE,
  RING,
  ringClient,
  USER,
} from "./phone-rings.test-fixture.ts";
import { executeRingBeforeMeetings } from "./ring-before-meetings.ts";

/** PostgREST's answer to a single-row request that matched nothing. */
function noRow() {
  return new Response(
    JSON.stringify({
      code: "PGRST116",
      details: "The result contains 0 rows",
      message: "",
    }),
    { status: 406, headers: { "Content-Type": "application/json" } },
  );
}

Deno.test(
  "the meeting rule is the caller's own and asks for the calendar when it is missing",
  async () => {
    const fixture = executorClient(
      (request: Request) =>
        request.url.includes("phone_ring_state")
          ? {
              reminders: [],
              rules: [],
              phones: [{ ...PHONE, calendar_allowed: false }],
            }
          : {
              id: RING,
              minutes_before: 5,
              meetings: "zoom",
              title_contains: "",
              sound: "irish_whistle",
            },
      200,
      MEMBER,
    );
    const result = await executeRingBeforeMeetings(
      { minutes_before: 5, meetings: "zoom", sound: "irish_whistle" },
      fixture.context,
      NOW,
    );
    assert("success" in result);
    assertEquals(result.sound, "חליל אירי");
    assertStringIncludes(result.notes[0], "היומן");
    assertEquals(fixture.calls.at(-1)?.body, {
      tenant_id: "t1",
      user_id: USER,
      meetings: "zoom",
      minutes_before: 5,
      title_contains: "",
      sound: "irish_whistle",
    });
  },
);

Deno.test("the list says when the phone is quiet or can't ring", async () => {
  const fixture = ringClient({
    phones: [
      { ...PHONE, sounds_allowed: false, synced_at: "2027-01-03T08:00:00Z" },
    ],
    ring: { text: "א", rings_at: "2027-01-04T16:00:00+00:00" },
  });
  const result = await executeListPhoneRings({}, fixture.context, NOW);
  assert("reminders" in result);
  assertEquals(result.reminders[0].id, RING);
  assertStringIncludes(result.notes[0], "לא התחבר");
  assertStringIncludes(result.notes[1], "כבויות");
});

Deno.test("cancelling reaches only the caller's own ring or rule", async () => {
  const fixture = executorClient(noRow, 200, MEMBER);
  const result = await executeCancelPhoneRing({ id: RING }, fixture.context);
  assert("error" in result);
  assertEquals(
    fixture.calls.map((call) => call.method),
    ["PATCH", "DELETE"],
  );
  for (const call of fixture.calls) {
    const query = new URL(call.url).searchParams;
    assertEquals(
      [query.get("id"), query.get("user_id"), query.get("tenant_id")],
      [`eq.${RING}`, `eq.${USER}`, "eq.t1"],
    );
  }
});

Deno.test(
  "without a phone the list says so, and only a new rule says it was not saved",
  async () => {
    const empty = { reminders: [], rules: [], phones: [] };
    const listed = await executeListPhoneRings(
      {},
      executorClient([empty], 200, MEMBER).context,
      NOW,
    );
    assert("notes" in listed);
    assertStringIncludes(listed.notes[0], "אף טלפון");
    assert(!listed.notes[0].includes("נשמר"));

    const fixture = executorClient([empty], 200, MEMBER);
    const rule = await executeRingBeforeMeetings(
      { minutes_before: 5, meetings: "zoom" },
      fixture.context,
      NOW,
    );
    assert("error" in rule);
    assertStringIncludes(String(rule.error), "לא נשמר: אף טלפון");
    assertEquals(fixture.calls.length, 1);
  },
);
