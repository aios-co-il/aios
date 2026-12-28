import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { FakeTime } from "jsr:@std/testing@1/time";
import { fakeSupabaseHttp } from "../../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../../_shared/testing/served-handler.ts";

const ORIGIN = "https://pulse-report.test";
const NOW = "2026-12-30T07:00:00Z";
const LEON = "10000000-0000-4000-8000-000000000001";
const AVIAD = "10000000-0000-4000-8000-000000000002";
const FELIX = "10000000-0000-4000-8000-000000000003";
const OTHER_ORG = "10000000-0000-4000-8000-000000000004";

describe("a pulse report task", () => {
  it("sends each campaigner their own clients and the owner the whole org, with no AI", async () => {
    const run = await runTask({
      campaigner_ids: [LEON, AVIAD],
      whole_org_ids: [FELIX],
    });

    assertEquals(
      run.messages.map((m) => m.chat_id),
      ["972500000001", "972500000002", "972500000003"],
    );
    const [leon, aviad, felix] = run.messages.map((m) => m.message);
    assertStringIncludes(leon, "Leon client");
    assertEquals(leon.includes("Aviad client"), false);
    assertStringIncludes(aviad, "Aviad client");
    assertStringIncludes(felix, "2 לקוחות פעילים");
    assertEquals(
      run.messages.every((m) => m.tenant_id === "tenant"),
      true,
    );
    assertEquals(run.aiCalls, 0);
    assertEquals(run.closed.status, "completed");
  });

  it("refuses the whole org to a non-owner, and anyone of another org", async () => {
    const run = await runTask({
      campaigner_ids: [OTHER_ORG],
      whole_org_ids: [LEON],
    });

    assertEquals(run.messages, []);
    assertEquals(run.closed.status, "failed");
  });

  it("fails, and names who is missing, when WhatsApp did not confirm", async () => {
    const run = await runTask({ campaigner_ids: [LEON, AVIAD] }, (chatId) =>
      chatId === "972500000001"
        ? { sent: false, status: "failed" }
        : { sent: true, status: "sent" },
    );

    assertEquals(run.closed.status, "failed");
    assertEquals(run.closed.result.error, "Leon: failed");
    assertStringIncludes(run.closed.result.final_output, "Aviad");
  });

  it("sends nothing from a pulse older than a day", async () => {
    const run = await runTask(
      { campaigner_ids: [LEON] },
      undefined,
      "2026-12-28T07:00:00Z",
    );

    assertEquals(run.messages, []);
    assertEquals(run.closed.status, "failed");
  });

  it("fails instead of running as AI work when its recipients are malformed", async () => {
    const run = await runTask({ campaigner_ids: "Leon" });

    assertEquals(run.messages, []);
    assertEquals(run.aiCalls, 0);
    assertEquals(run.closed.status, "failed");
  });
});

type Message = { tenant_id: string; chat_id: string; message: string };
type Closed = {
  status: string;
  result: { error?: string; final_output: string };
};

/** Runs the real handler on a task with this pulse_report. */
async function runTask(
  pulseReport: Record<string, unknown>,
  answer: (chatId: string) => unknown = () => ({ sent: true, status: "sent" }),
  calculatedAt = "2026-12-30T05:00:00Z",
) {
  const time = new FakeTime(NOW);
  const messages: Array<Message> = [];
  let aiCalls = 0;
  const http = fakeSupabaseHttp({
    supabaseUrl: ORIGIN,
    tables: {
      agent_tasks: [
        {
          id: "task",
          tenant_id: "tenant",
          title: "pulse",
          status: "running",
          enabled: true,
          run_count: 0,
          result: { pulse_report: pulseReport },
        },
      ],
      campaigners: [
        campaigner(LEON, "Leon", "0500000001"),
        campaigner(AVIAD, "Aviad", "0500000002"),
        campaigner(FELIX, "Felix", "0500000003"),
        campaigner(OTHER_ORG, "Stranger", "0500000004", "other"),
      ],
      client_team: [
        teamLink(LEON, "c1"),
        teamLink(AVIAD, "c2"),
        // Another org's link never widens a report.
        teamLink(LEON, "c2", "other"),
      ],
      campaign_pulse_snapshots: [
        snapshot("c1", "Leon client", calculatedAt),
        snapshot("c2", "Aviad client", calculatedAt),
      ],
      tenants: [{ id: "tenant", slug: "org" }],
      crm_tables: [],
      campaign_alerts: [],
    },
    rpc: {
      carmen_report_staff: () => [
        {
          user_id: "u",
          full_name: "Felix",
          phone: "0500000003",
          is_owner: true,
        },
        {
          user_id: "v",
          full_name: "Leon",
          phone: "0500000001",
          is_owner: false,
        },
      ],
    },
  });
  /** Answers the two functions a task may call; the rest is the fake database. */
  async function fetchImpl(input: string | URL | Request, init?: RequestInit) {
    const request = new Request(input, init);
    if (request.url.endsWith("/functions/v1/claude-notify")) {
      const message: Message = await request.json();
      messages.push(message);
      return Response.json(answer(message.chat_id));
    }
    if (request.url.endsWith("/functions/v1/run-ai-agent")) {
      aiCalls++;
      return Response.json({});
    }
    return await http.fetch(request);
  }
  try {
    await withRuntime(
      {
        env: {
          SUPABASE_URL: ORIGIN,
          SUPABASE_SERVICE_ROLE_KEY: "service",
          SUPABASE_ANON_KEY: "anon",
        },
        fetch: fetchImpl,
      },
      async () => {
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
      },
    );
  } finally {
    time.restore();
  }
  const closed = http.calls.filter((call) => call.method === "PATCH").at(-1)
    ?.body as Closed;
  return { messages, aiCalls, closed };
}

/** A client_team row, whose org is its campaigner's. */
function teamLink(
  campaigner_id: string,
  client_id: string,
  tenant_id = "tenant",
) {
  return { campaigner_id, client_id, campaigners: { tenant_id } };
}

function campaigner(
  id: string,
  full_name: string,
  phone: string,
  tenant_id = "tenant",
) {
  return { id, full_name, phone, tenant_id, active: true };
}

function snapshot(client_id: string, name: string, calculated_at: string) {
  return {
    tenant_id: "tenant",
    client_id,
    agency_id: null,
    clients: { name },
    agencies: null,
    calculated_at,
    data_fresh_through: null,
    status: "healthy",
    campaign_goal_mode: "leads",
    is_ecommerce: false,
    spend_7d: 100,
    lead_spend_7d: 100,
    ecommerce_spend_7d: 0,
    leads_7d: 5,
    cpl_7d: 20,
    cpl_change_pct: null,
    purchases_7d: 0,
    revenue_7d: 0,
    roas_7d: null,
    roas_change_pct: null,
    lead_goal_status: "healthy",
    ecommerce_goal_status: null,
    flags: [],
    source: "test",
    last_meta_change_at: null,
    last_meta_change_type: null,
    last_meta_change_actor: null,
    last_meta_change_object: null,
    meta_change_availability: null,
    campaign_breakdown: [],
  };
}
