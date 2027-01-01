import { assertEquals, assertObjectMatch } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { isOwnReminder } from "../../_shared/claude-byo/reminder-proof.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { executeCreateAgentTask } from "./create-agent-task.ts";
import type { CreateAgentTaskArgs } from "./task-creation.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-key");

const ORG = "33333333-3333-4333-8333-333333333333";
const DANA = "11111111-1111-4111-8111-111111111111";
const AT = "2099-01-02T14:00:00Z";
const ASK = { title: "תזכורת", description: "להתקשר לאמא", scheduled_at: AT };
const PRIMARY = {
  id: "line",
  user_id: "owner",
  integration_type: "manus_wa",
  settings: { carmen_role: "primary" },
};

const TEAM = { recipient_kind: "staff", sender_staff: true };
const CLIENT = { recipient_kind: "client", sender_staff: false };

/** create_agent_task as a member calls it from the AIOS chat, where no WhatsApp chat is known. */
async function typedReminder(
  args: Partial<CreateAgentTaskArgs>,
  org: Record<string, unknown> = {},
  context: Partial<ToolExecutionContext> = {},
) {
  const rows: Record<string, unknown> = {
    tenant_users: [{ user_id: DANA }],
    tenant_member_phones: { phone: "972500000001" },
    tenant_integrations: [PRIMARY],
    resolve_send_recipient: TEAM,
    agent_tasks: {
      id: "task",
      title: ASK.title,
      status: "pending",
      scheduled_at: AT,
    },
    ...org,
  };
  const fixture = executorClient(
    [],
    200,
    {
      agentId: "agent",
      tenantId: ORG,
      actorUserId: DANA,
      ...context,
    },
    undefined,
    (url) => rows[url.pathname.split("/").at(-1) ?? ""] ?? null,
  );
  const result = await executeCreateAgentTask(
    { ...ASK, ...args },
    fixture.context,
  );
  const saved = fixture.calls.find(
    (call) => call.method === "POST" && call.url.includes("/agent_tasks"),
  )?.body;
  return {
    result: result as Record<string, unknown>,
    saved: saved as Record<string, unknown> | undefined,
    calls: fixture.calls,
  };
}

describe("a reminder typed in the AIOS chat", () => {
  it("is saved to arrive at the member's own phone", async () => {
    const { result, saved, calls } = await typedReminder({});

    assertObjectMatch(saved ?? {}, {
      created_by: DANA,
      result: {
        notify: { surface: "own_phone", tenant_id: ORG },
        reminder_delivery: { message: ASK.description },
      },
    });
    const { notify } = saved?.result as { notify: { proof: string } };
    const owner = { tenantId: ORG, userId: DANA, chatId: "own_phone" };
    assertEquals(
      await isOwnReminder({ ...owner, message: ASK.description }, notify.proof),
      true,
    );
    assertEquals(result.reminder_phone, "972500000001");
    // Every read of the destination stays in the caller's org.
    const reads = calls.filter((call) => call.method === "GET");
    assertEquals(
      reads.map((call) => new URL(call.url).searchParams.get("tenant_id")),
      [`eq.${ORG}`, `eq.${ORG}`, `eq.${ORG}`],
    );
  });

  it("goes to the member's active campaigner phone when no admin set one", async () => {
    const { result } = await typedReminder(
      {},
      {
        tenant_member_phones: null,
        profiles: { campaigner_id: "camp" },
        campaigners: { phone: "050-000-0002" },
      },
    );

    assertEquals(result.reminder_phone, "972500000002");
  });

  it("is not saved, and says so, when it could not arrive", async () => {
    // The 30th of February never comes.
    const never = {
      schedule_type: "daily",
      scheduled_at: undefined,
      cron_expression: "0 9 30 2 *",
    } as const;
    const cases: Array<
      [Partial<CreateAgentTaskArgs>, Record<string, unknown>]
    > = [
      [never, {}],
      [{}, { resolve_send_recipient: CLIENT }],
      [{ scheduled_at: undefined }, {}],
      [{}, { tenant_member_phones: null }],
      [{}, { tenant_users: [] }],
      [{}, { tenant_integrations: [] }],
    ];
    for (const [args, org] of cases) {
      const { result, saved } = await typedReminder(args, org);

      assertEquals(saved, undefined);
      assertEquals(String(result.error).startsWith("התזכורת לא נשמרה"), true);
    }
  });

  it("whose one-time hour has passed is refused with the present time in UTC", async () => {
    const anHourAgo = new Date(Date.now() - 3_600_000).toISOString();
    const { result, saved } = await typedReminder({ scheduled_at: anHourAgo });

    assertEquals(saved, undefined);
    assertEquals(String(result.error).includes("כבר עבר"), true);
    const today = new Date().toISOString().slice(0, 10);
    assertEquals(String(result.error).includes(today), true);
  });

  it("for this very minute is still saved", async () => {
    const { saved } = await typedReminder({
      scheduled_at: new Date(Date.now() - 30_000).toISOString(),
    });

    assertEquals(saved?.title, ASK.title);
  });

  it("whose text is a brief about the member is refused", async () => {
    const { result, saved } = await typedReminder({
      description: "המשתמש ביקש לבדוק אם אפשר להפעיל התראה לעוד דקה.",
    });

    assertEquals(saved, undefined);
    assertEquals(String(result.error).includes("מילה במילה"), true);
  });

  it("about something to do for another user is saved", async () => {
    for (const description of [
      "לשלוח למשתמש החדש את מדריך ההתקנה",
      "לשלוח למשתמש חדש את מדריך ההתקנה",
      "לשלוח למשתמשת החדשה את מדריך ההתקנה",
    ]) {
      const { saved } = await typedReminder({ description });
      assertEquals(Boolean(saved), true, description);
    }
  });

  it("that is a brief about the member is refused, whatever word follows", async () => {
    for (const description of [
      "להזכיר למשתמש היום להתקשר",
      "להזכיר למשתמש הערב לקחת כדור",
      "להזכיר למשתמש אחר הצהריים להתקשר לאמא",
      "להזכיר למשתמש אחר כך להתקשר",
      "לשלוח למשתמש הודעה שיש פגישה",
      "להזכיר למשתמשת אחרי הפגישה לאכול",
    ]) {
      const { saved } = await typedReminder({ description });
      assertEquals(saved, undefined, description);
    }
  });

  it("without a time is refused from a person's own Claude too", async () => {
    const { saved } = await typedReminder(
      { scheduled_at: undefined },
      {},
      {
        waNotify: { surface: "own_claude", chat_id: "972500000001@c.us" },
      },
    );

    assertEquals(saved, undefined);
  });

  it("with a condition is reported as agent work, not as a message", async () => {
    const { result, saved } = await typedReminder({
      description: "להזכיר לי אם יש ליד חדש",
    });

    assertEquals(saved?.result, null);
    assertEquals(String(result.note).includes("לא תישלח למשתמש"), true);
  });
});
