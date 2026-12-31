import { assertEquals, assertObjectMatch } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { fakeSupabaseHttp } from "../../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../../_shared/testing/served-handler.ts";

const ORIGIN = "https://own-phone.test";
const ENV = {
  SUPABASE_URL: ORIGIN,
  SUPABASE_SERVICE_ROLE_KEY: "service",
  SUPABASE_ANON_KEY: "anon",
};
const TEXT = "להתקשר לאמא";
const ORG = "33333333-3333-4333-8333-333333333333";
const DANA = "11111111-1111-4111-8111-111111111111";

/** The org's rows: Dana with a phone, and one primary Carmen line. */
function orgTables(): Record<string, Array<Record<string, unknown>>> {
  return {
    tenant_users: [{ tenant_id: ORG, user_id: DANA, role: "owner" }],
    tenant_member_phones: [
      { tenant_id: ORG, user_id: DANA, phone: "972500000001" },
      { tenant_id: "org-2", user_id: DANA, phone: "972500000009" },
    ],
    tenant_integrations: [
      {
        id: "line",
        tenant_id: ORG,
        user_id: DANA,
        integration_type: "manus_wa",
        is_active: true,
        settings: { carmen_role: "primary" },
        created_at: "2026-01-01T00:00:00Z",
      },
    ],
    profiles: [],
    campaigners: [],
    agent_tasks: [],
    user_roles: [{ tenant_id: ORG, user_id: DANA, role: "owner" }],
  };
}

/** Runs Dana's due reminder through the real endpoint; `sendStatus` is the line's answer. */
async function runReminder({
  sendStatus = 200,
  runCount = 0,
  createdBy = DANA,
  text = TEXT,
  schedule = {},
  edit,
}: {
  sendStatus?: number;
  runCount?: number;
  createdBy?: string;
  text?: string;
  schedule?: Record<string, unknown>;
  edit?: (tables: ReturnType<typeof orgTables>) => void;
} = {}) {
  const tables = orgTables();
  edit?.(tables);
  const sends: Array<unknown> = [];
  const http = fakeSupabaseHttp({ supabaseUrl: ORIGIN, tables });

  /** Answers the WhatsApp sender and leaves the rest to the fake database. */
  async function fetcher(input: string | URL | Request, init?: RequestInit) {
    const request = new Request(input, init);
    if (!new URL(request.url).pathname.startsWith("/functions/v1/")) {
      return await http.fetch(request);
    }
    sends.push(await request.json());
    return Response.json(
      { success: sendStatus === 200 },
      { status: sendStatus },
    );
  }

  return await withRuntime({ env: ENV, fetch: fetcher }, async () => {
    // Imported here: _shared/security.ts reads the service key when it loads.
    const { signOwnReminder } =
      await import("../../_shared/claude-byo/reminder-proof.ts");
    const proof = await signOwnReminder({
      tenantId: ORG,
      userId: DANA,
      chatId: "own_phone",
      message: TEXT,
    });
    tables.agent_tasks.push({
      id: "task",
      tenant_id: ORG,
      agent_id: "agent",
      title: "תזכורת",
      status: "pending",
      run_count: runCount,
      created_by: createdBy,
      ...schedule,
      result: {
        notify: { surface: "own_phone", chat_id: "own_phone", proof },
        reminder_delivery: { message: text },
      },
    });
    const handler = await servedHandler(
      new URL("../index.ts", import.meta.url),
    );
    await handler(
      new Request(`${ORIGIN}/functions/v1/run-agent-task`, {
        method: "POST",
        headers: { Authorization: "Bearer service" },
        body: JSON.stringify({ task_id: "task" }),
      }),
    );
    const last = http.calls.filter((call) => call.method === "PATCH").at(-1);
    return { sends, saved: last?.body as Record<string, unknown> };
  });
}

describe("a reminder a member typed in the AIOS chat", () => {
  it("reaches their own phone in that org from its Carmen line", async () => {
    const { sends, saved } = await runReminder();

    assertEquals(sends.length, 1);
    assertObjectMatch(sends[0] as Record<string, unknown>, {
      tenantId: ORG,
      integrationId: "line",
      phoneNumber: "972500000001",
      message: TEXT,
      sendKind: "staff_alert",
    });
    assertEquals(saved.status, "completed");
  });

  it("is tried again when the line refuses, and given up after five runs", async () => {
    const first = await runReminder({ sendStatus: 500 });
    const fifth = await runReminder({ sendStatus: 500, runCount: 4 });

    assertEquals(first.saved.status, "pending");
    assertEquals(fifth.saved.status, "failed");
  });

  it("that repeats is tried again soon after its time, not a day later", async () => {
    const soon = await runReminder({
      sendStatus: 500,
      schedule: dailySince(1),
    });
    const late = await runReminder({
      sendStatus: 500,
      schedule: dailySince(45),
    });

    assertEquals(soon.saved.status, "pending");
    const wait = Date.parse(String(soon.saved.next_run)) - Date.now();
    assertEquals(wait > 0 && wait <= 5 * 60 * 1000, true);
    assertEquals(late.saved.status, "failed");
    assertEquals("next_run" in late.saved, false);
  });

  it("is not sent twice when the line cannot say whether it left", async () => {
    const { sends, saved } = await runReminder({ sendStatus: 504 });

    assertEquals(sends.length, 1);
    assertObjectMatch(saved, {
      status: "completed",
      result: { delivery_unknown: true },
    });
  });

  it("goes nowhere when it was edited, or the person left or has no phone", async () => {
    for (const changed of [
      { createdBy: "22222222-2222-4222-8222-222222222222" },
      { text: "טקסט אחר" },
      { text: "" },
      { edit: clear("tenant_users") },
      { edit: clear("tenant_member_phones") },
    ]) {
      const { sends, saved } = await runReminder(changed);

      assertEquals(sends, []);
      assertEquals(saved.status, "failed");
    }
  });
});

/** A daily schedule whose last time was this many minutes ago. */
function dailySince(minutes: number) {
  const at = new Date(Date.now() - minutes * 60 * 1000);
  return {
    schedule_type: "recurring",
    cron_expression: `${at.getUTCMinutes()} ${at.getUTCHours()} * * *`,
    timezone: "UTC",
  };
}

/** Empties one of the org's tables. */
function clear(table: string) {
  return (tables: ReturnType<typeof orgTables>) => {
    tables[table] = [];
  };
}
