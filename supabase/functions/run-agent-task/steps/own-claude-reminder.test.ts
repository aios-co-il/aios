import { FakeTime } from "jsr:@std/testing@1/time";
import { assertEquals, assertObjectMatch } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import {
  daniRequest,
  ownChatTables,
} from "../../_shared/claude-byo/own-chat.test-fixture.ts";
import { fakeSupabaseHttp } from "../../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../../_shared/testing/served-handler.ts";

const ORIGIN = "https://reminder.test";
const ENV = {
  SUPABASE_URL: ORIGIN,
  SUPABASE_SERVICE_ROLE_KEY: "service",
  SUPABASE_ANON_KEY: "anon",
};
const TEXT = "דני, צריך להתאמן";

/** The proof AIOS stored when Dani asked for the reminder. */
async function daniProof(): Promise<string> {
  return await withRuntime({ env: ENV, fetch }, async () => {
    // Imported here: _shared/security.ts reads the service key when it loads.
    const { signOwnReminder } =
      await import("../../_shared/claude-byo/reminder-proof.ts");
    return await signOwnReminder({
      tenantId: "org-1",
      userId: "dani",
      chatId: "972500000001@c.us",
      message: TEXT,
    });
  });
}

/** Runs a due reminder Dani asked for through the real endpoint; `sendStatus` is the line's answer. */
async function runReminder({
  sendStatus = 200,
  runCount = 0,
  createdBy = "dani",
  chatId = "972500000001@c.us",
  text = TEXT,
  proof: storedProof,
  edit,
}: {
  sendStatus?: number;
  runCount?: number;
  createdBy?: string;
  chatId?: string;
  text?: string;
  proof?: unknown;
  edit?: (tables: ReturnType<typeof ownChatTables>) => void;
} = {}) {
  const proof = storedProof === undefined ? await daniProof() : storedProof;
  const people = ownChatTables();
  people.tenant_claude_requests.push(daniRequest());
  edit?.(people);
  const time = new FakeTime("2026-12-27T07:00:00Z");
  const sends: Array<{ fn: string; body: unknown }> = [];
  const http = fakeSupabaseHttp({
    supabaseUrl: ORIGIN,
    tables: {
      ...people,
      agent_tasks: [
        {
          id: "task",
          tenant_id: "org-1",
          agent_id: "agent",
          title: "תזכורת",
          status: "pending",
          run_count: runCount,
          created_by: createdBy,
          result: {
            notify: { surface: "own_claude", chat_id: chatId, proof },
            reminder_delivery: { message: text },
          },
        },
      ],
    },
  });

  /** Answers the two senders and leaves the rest to the fake database. */
  async function fetcher(input: string | URL | Request, init?: RequestInit) {
    const request = new Request(input, init);
    const fn = new URL(request.url).pathname.split("/functions/v1/")[1];
    if (!fn) {
      return await http.fetch(request);
    }
    sends.push({ fn, body: await request.json() });
    return Response.json(
      { success: sendStatus === 200 },
      { status: sendStatus },
    );
  }

  try {
    const response = await withRuntime(
      {
        env: ENV,
        fetch: fetcher,
      },
      async () => {
        const handler = await servedHandler(
          new URL("../index.ts", import.meta.url),
        );
        return await handler(
          new Request(`${ORIGIN}/functions/v1/run-agent-task`, {
            method: "POST",
            headers: { Authorization: "Bearer service" },
            body: JSON.stringify({ task_id: "task" }),
          }),
        );
      },
    );
    const last = http.calls.filter((call) => call.method === "PATCH").at(-1);
    return { response, sends, saved: last?.body as Record<string, unknown> };
  } finally {
    time.restore();
  }
}

describe("a reminder asked from a person's own Claude", () => {
  it("reaches their own chat in writing and by voice, without an AI run", async () => {
    const { response, sends, saved } = await runReminder();

    assertEquals(response.status, 200);
    assertEquals(
      sends.map((send) => send.fn),
      ["send-manus-wa-message", "send-manus-wa-voice"],
    );
    assertObjectMatch(sends[0].body as Record<string, unknown>, {
      tenantId: "org-1",
      integrationId: "line-dani",
      phoneNumber: "972500000001",
      message: "דני, צריך להתאמן",
    });
    assertEquals(saved.status, "completed");
  });

  it("is tried again when the line refuses, and given up after five runs", async () => {
    const first = await runReminder({ sendStatus: 500 });
    const fifth = await runReminder({ sendStatus: 500, runCount: 4 });

    assertEquals(first.saved.status, "pending");
    assertEquals(fifth.saved.status, "failed");
  });

  it("is not sent twice when delivery is unknown", async () => {
    const { saved } = await runReminder({ sendStatus: 504 });

    assertEquals(saved.status, "completed");
    assertObjectMatch(saved, { result: { delivery_unknown: true } });
  });

  it("goes nowhere when the person, chat, text or proof of the stored task was edited", async () => {
    for (const edited of [
      { createdBy: "raya" },
      { chatId: "972500000002@c.us" },
      { text: "טקסט אחר" },
      { text: "" },
      { proof: null },
    ]) {
      const { sends, saved } = await runReminder(edited);

      assertEquals(sends, []);
      assertEquals(saved.status, "failed");
    }
  });

  it("goes nowhere when the connection moved to another phone", async () => {
    const { sends, saved } = await runReminder({
      edit: (tables) => {
        tables.tenant_claude_routes[0].allowed_phones = ["972500000003"];
      },
    });

    assertEquals(sends, []);
    assertEquals(saved.status, "failed");
  });

  it("goes nowhere once the person's connection is off", async () => {
    const { sends, saved } = await runReminder({
      edit: (tables) => {
        tables.tenant_claude_links[0].status = "disabled";
      },
    });

    assertEquals(sends, []);
    assertEquals(saved.status, "failed");
  });

  it("reaches the phone that asked, not a later writer on the same connection", async () => {
    const { sends } = await runReminder({
      edit: (tables) => {
        tables.tenant_claude_routes[0].allowed_phones = [
          "972500000001",
          "972500000003",
        ];
        tables.tenant_claude_requests.unshift(
          daniRequest({ chat_phone: "972500000003" }),
        );
      },
    });

    assertObjectMatch(sends[0].body as Record<string, unknown>, {
      phoneNumber: "972500000001",
    });
  });
});
