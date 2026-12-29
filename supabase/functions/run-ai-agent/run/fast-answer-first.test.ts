import { assertEquals } from "jsr:@std/assert@1";
import { answerFastFirst, fastFirstTarget } from "./fast-answer-first.ts";
import type { RunState } from "./state.ts";
import type { ProjectCaller } from "../project-routes/authorize.ts";

type FastCall = {
  conversationId: string | null;
  message: string;
  sharedMemoryUserId: string | null;
};

function fakeRun(
  overrides: Record<string, unknown> = {},
  answer: Response | null = new Response("fast"),
) {
  const calls: Array<FastCall> = [];
  const run = {
    command_text: "מה שלומך?",
    isCarmenAgent: true,
    resolvedTenantId: "tenant-a",
    callerName: "דנה",
    callerRole: "member",
    callerManagedAgencyIds: [],
    personaSource: null,
    agent_id: "agent-a",
    agent: { name: "לילו" },
    projectRoutes: [],
    input: { emit: () => {}, bodyJson: {}, surface: "aios" },
    supabase: {},
    dependencies: {
      tryFastLane: (_db: unknown, _emit: unknown, turn: FastCall) => {
        calls.push(turn);
        return Promise.resolve(answer);
      },
    },
    ...overrides,
  } as unknown as RunState;
  return { run, calls };
}

const appCaller = { channel: "app", userId: "user-a" } as ProjectCaller;
const conversation = { id: "conv-a", history: [] };

Deno.test(
  "a small question in a routed app chat gets the fast answer",
  async () => {
    const { run, calls } = fakeRun();
    const reply = await answerFastFirst(run, appCaller, conversation);
    assertEquals(await reply?.text(), "fast");
    assertEquals(calls[0].conversationId, "conv-a");
    assertEquals(calls[0].sharedMemoryUserId, null);
  },
);

Deno.test("words before a hand-over never reach the chat", async () => {
  for (const answer of [null, new Response("fast")]) {
    const shown: Array<unknown> = [];
    const { run } = fakeRun({
      input: {
        emit: (event: unknown) => shown.push(event),
        bodyJson: {},
        surface: "aios",
      },
      dependencies: {
        tryFastLane: (_db: unknown, emit: (event: unknown) => void) => {
          emit("רגע, אני על זה.");
          return Promise.resolve(answer);
        },
      },
    });
    await answerFastFirst(run, appCaller, conversation);
    assertEquals(shown, answer ? ["רגע, אני על זה."] : []);
  }
});

Deno.test("a hand-over leaves the message for the Claude", async () => {
  const { run } = fakeRun({}, null);
  assertEquals(await answerFastFirst(run, appCaller, conversation), null);
});

Deno.test(
  "only the owner with project routes reads the shared memory",
  async () => {
    const { run, calls } = fakeRun({ projectRoutes: [{ id: "route-a" }] });
    await answerFastFirst(run, appCaller, conversation);
    assertEquals(calls[0].sharedMemoryUserId, "user-a");
  },
);

Deno.test("pictures, WhatsApp and approvals skip the fast lane", async () => {
  const withPictures = fakeRun({
    input: {
      emit: () => {},
      bodyJson: { attachments: [{ path: "x" }] },
      surface: "aios",
    },
  });
  assertEquals(
    await answerFastFirst(withPictures.run, appCaller, conversation),
    null,
  );
  const whatsapp = fakeRun();
  assertEquals(
    await answerFastFirst(
      whatsapp.run,
      { channel: "whatsapp", userId: "user-a" } as ProjectCaller,
      conversation,
    ),
    null,
  );
  const device = fakeRun({
    input: {
      emit: () => {},
      bodyJson: { device: { tools: ["browser_read_page"] } },
      surface: "aios",
    },
  });
  const approval = fakeRun({ command_text: "מאשר" });
  assertEquals(
    await answerFastFirst(approval.run, appCaller, conversation),
    null,
  );
  assertEquals(
    await answerFastFirst(device.run, appCaller, conversation),
    null,
  );
  const workshop = fakeRun({ inWorkshopRequest: true });
  assertEquals(
    await answerFastFirst(workshop.run, appCaller, conversation),
    null,
  );
  const skills = fakeRun({ task_skills: ["skill-a"] });
  assertEquals(
    await answerFastFirst(skills.run, appCaller, conversation),
    null,
  );
  assertEquals(
    [withPictures, whatsapp, approval, device, workshop, skills].map(
      (fake) => fake.calls.length,
    ),
    [0, 0, 0, 0, 0, 0],
  );
});

Deno.test("only the owner's default project gets the fast lane first", () => {
  const route = (is_default: boolean) =>
    ({ id: "r", label: "לילו", is_default }) as never;
  assertEquals(
    fastFirstTarget({ route: route(false), content: "x", byDefault: true }),
    true,
  );
  assertEquals(fastFirstTarget({ route: route(true), content: "x" }), true);
  assertEquals(fastFirstTarget({ route: route(false), content: "x" }), false);
});
