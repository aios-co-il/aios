import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { executorClient } from "./executor-client.test-fixture.ts";
import { NOW, USER } from "./phone-rings.test-fixture.ts";
import { executeRunOnPhone } from "./run-on-phone.ts";

const ID = "55555555-5555-4555-8555-555555555555";
const ADDED = {
  status: "added",
  id: ID,
  app: "zumi",
  synced_at: "2027-01-04T07:58:00Z",
};

/** Runs the tool as a signed-in member, with what the database answers to phone_request_add. */
async function run(
  args: Record<string, unknown>,
  answer: unknown = ADDED,
  caller: Parameters<typeof executorClient>[2] = { actorUserId: USER },
) {
  const fixture = executorClient(() => answer, 200, caller);
  const result = await executeRunOnPhone(args, fixture.context, NOW);
  return { result, calls: fixture.calls };
}

Deno.test(
  "an action waits for the caller, in their org, and isn't called done",
  async () => {
    const { result, calls } = await run({
      action: "open_app",
      app_name: " Spotify ",
      tenant_id: "other",
    });
    assert("status" in result);
    assertEquals(result.status, "waiting_on_phone");
    assertStringIncludes(result.link, `/phone/${ID}`);
    assertEquals(result.notes.length, 1);
    assertStringIncludes(result.notes[0], "עוד לא בוצעה");
    assertEquals(
      calls.map((call) => call.body),
      [
        {
          p_tenant_id: "t1",
          p_user_id: USER,
          p_tool: "open_app",
          p_arguments: { app_name: "Spotify" },
          p_needs: "open_app",
        },
      ],
    );
  },
);

Deno.test("each action goes in the arguments its tool takes", async () => {
  const cases: Array<[Record<string, unknown>, unknown, string]> = [
    [
      { action: "media_control", media_action: "volume_up" },
      { action: "volume_up" },
      "media_control",
    ],
    [{ action: "turn_on_gps" }, {}, "turn_on_gps"],
    [
      { action: "tidy_phone", tidy: "contacts" },
      { what: "contacts" },
      "tidy_phone:contacts",
    ],
  ];
  for (const [args, sent, needs] of cases) {
    const body = (await run(args)).calls[0].body as Record<string, unknown>;
    assertEquals([body.p_arguments, body.p_needs], [sent, needs]);
  }
});

Deno.test("a phone that went quiet is named in the notes", async () => {
  const { result } = await run(
    { action: "turn_on_gps" },
    { ...ADDED, synced_at: "2027-01-04T05:00:00Z" },
  );
  assert("notes" in result);
  assertEquals(result.notes.length, 2);
});

Deno.test("nothing is saved for an unknown action or caller", async () => {
  for (const args of [
    { action: "call_phone", phone: "050" },
    { action: "find_contact" },
    { action: "toString" },
    { action: "open_app" },
    { action: "open_app", app_name: {} },
    { action: "open_app", app_name: { toString: null } },
    { action: "media_control", media_action: "louder" },
    { action: "tidy_phone", tidy: "all" },
  ]) {
    const { result, calls } = await run(args);
    assert("error" in result, JSON.stringify(args));
    assertEquals(calls, []);
  }
  const unknown = await run({ action: "turn_on_gps" }, ADDED, {});
  assert("error" in unknown.result);
  assertEquals(unknown.calls, []);
});

Deno.test("no phone, and an app too old for it, are refused", async () => {
  for (const [status, words] of [
    ["no_phone", "לא מחובר"],
    ["unsupported", "עדכון האפליקציה"],
  ]) {
    const { result } = await run({ action: "turn_on_gps" }, { status });
    assert("error" in result);
    assertStringIncludes(result.error, words);
  }
});
