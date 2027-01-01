import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { answerPhoneTurn } from "./turn.ts";
import { phoneDoneNote } from "./done-note.ts";
import type { PhoneChoice } from "./ask.ts";
import type { RunState } from "../run/state.ts";

const step = {
  name: "open_app",
  arguments: '{"app_name":"Spotify"}',
  output: "Spotify נפתחת.",
};

function failing(): Promise<PhoneChoice> {
  throw new Error("must not be asked");
}

/** A typed app message, with the filters and the rows its queries used. */
function typedRun(
  overrides: Record<string, unknown> = {},
  steps: Array<typeof step> = [],
) {
  const events: Array<Record<string, unknown>> = [];
  const saved: Array<Record<string, unknown>> = [];
  const filters: Array<[string, unknown]> = [];
  const row = { data: { id: "conv-a", messages: [] }, error: null };
  const query = {
    select: () => query,
    update: (value: Record<string, unknown>) => (saved.push(value), query),
    eq: (column: string, value: unknown) => (
      filters.push([column, value]),
      query
    ),
    maybeSingle: () => Promise.resolve(row),
    then: (resolve: (value: unknown) => void) => resolve({ error: null }),
  };
  const run = {
    command_text: "תזכירי לי בעוד דקה לשתות מים",
    conversation_id: "conv-a",
    isCarmenAgent: true,
    resolvedTenantId: "tenant-a",
    callerUserId: "user-a",
    agent: { name: "לילו" },
    supabase: { from: () => query },
    dependencies: { corsHeaders: {} },
    input: {
      emit: (event: Record<string, unknown>) => events.push(event),
      surface: "internal_chat",
      request: { authKind: "user" },
      bodyJson: {
        phone: {
          tools: [{ name: "set_reminder", description: "", parameters: {} }],
          steps,
        },
      },
    },
    ...overrides,
  } as unknown as RunState;
  return { run, events, saved, filters };
}

function choosing(choice: PhoneChoice) {
  return () => Promise.resolve(choice);
}

Deno.test(
  "a chosen tool goes to the phone and nothing is saved yet",
  async () => {
    const { run, events, saved } = typedRun();
    const calls = [{ name: "set_reminder", arguments: "{}" }];
    const response = await answerPhoneTurn(
      run,
      choosing({ kind: "calls", calls }),
    );
    assertEquals(response?.status, 200);
    assertEquals(events.at(-1), { type: "phone_calls", calls });
    assertEquals(saved, []);
  },
);

Deno.test(
  "the answer is shown and saved in the caller's own chat",
  async () => {
    const { run, events, saved, filters } = typedRun();
    await answerPhoneTurn(run, choosing({ kind: "answer", text: "נקבעה" }));
    assertEquals(events.slice(-2), [
      { type: "phone_answer" },
      { type: "token", content: "נקבעה" },
    ]);
    assertEquals(saved.length, 1);
    assertEquals(filters.slice(-3), [
      ["id", "conv-a"],
      ["user_id", "user-a"],
      ["tenant_id", "tenant-a"],
    ]);
  },
);

Deno.test(
  "what the phone did goes on with a message that is handed over",
  async () => {
    const { run } = typedRun({}, [step]);
    const handedOver = choosing({
      kind: "not_for_phone",
      reason: "handed_over",
    });
    assertEquals(await answerPhoneTurn(run, handedOver), undefined);
    assertStringIncludes(phoneDoneNote(run), "open_app: Spotify נפתחת.");
    assertEquals(phoneDoneNote({ phoneSteps: undefined }), "");
  },
);

Deno.test("only a signed-in person's own typed message is asked", async () => {
  const input = typedRun().run.input;
  let asked = 0;
  function countedChoice() {
    asked++;
    return failing();
  }
  for (const overrides of [
    { callerUserId: null },
    { automationRun: true },
    { command_text: "מה מצב הקמפיינים?" },
    { input: { ...input, request: { authKind: "service" } } },
    { input: { ...input, surface: "whatsapp" } },
    { input: { ...input, bodyJson: {} } },
  ]) {
    const { run, events } = typedRun(overrides);
    assertEquals(await answerPhoneTurn(run, countedChoice), undefined);
    assertEquals(events, []);
  }
  assertEquals(asked, 0);
});

Deno.test("a failure leaves the message to the chat", async () => {
  const { run } = typedRun({}, [step]);
  assertEquals(await answerPhoneTurn(run, failing), undefined);
  assertEquals(run.phoneSteps, [step]);
});
