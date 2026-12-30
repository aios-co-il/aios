import { assertEquals } from "jsr:@std/assert@1";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import type { ApprovalExecResult } from "../approvals/executor.ts";
import { CHAT_APPROVED_AD_TOOLS } from "./chat-approved-ads.ts";
import { OWNER_USER_ID } from "../../_shared/carmen/owner-connection.ts";
import { handleDirectTool } from "./handle.ts";

const TENANT = "t1";
const OTHER_USER = "22222222-2222-4222-8222-222222222222";
Deno.env.set("CARMEN_MCP_TENANT_ID", TENANT);

const QUEUED = { pending_approval: true, approval_id: "new-row" };
const EXECUTED: ApprovalExecResult = {
  success: true,
  approval_id: "new-row",
  claim_execution: true,
  guardrail: null,
};

type Call = {
  caller: string;
  name: string;
  args?: Record<string, unknown>;
  answer?: Record<string, unknown>;
  outcome?: ApprovalExecResult;
  tenantId?: string;
  userId?: string | null;
};

/** Makes the ad call through handleDirectTool; returns the answer and the rows run. */
async function callAd({
  caller,
  name,
  args = {},
  answer = QUEUED,
  outcome = EXECUTED,
  tenantId = TENANT,
  userId = OWNER_USER_ID,
}: Call) {
  const ran: Array<[string, string]> = [];
  const { context } = executorClient((request) => {
    const table = new URL(request.url).pathname.split("/").at(-1);
    if (table === "ai_agents") {
      return [
        {
          id: "agent",
          name: "Carmen",
          is_carmen: true,
          active: true,
          allowed_tools: [name],
          disabled_tools: [],
        },
      ];
    }
    return table === "user_roles"
      ? [{ role: "owner" }]
      : { campaigner_id: null };
  });
  const response = await handleDirectTool(
    {
      tenant_id: tenantId,
      user_id: userId,
      direct_tool: { action: "call", caller, name, args },
    },
    context.supabase,
    {
      executeTool: async () => answer,
      runsAsCarmen: (value) => value === "claude",
      runApproval: async (approvalId, approvedBy) => {
        ran.push([approvalId, approvedBy]);
        return outcome;
      },
    },
  );
  const body = await response.json();
  return { result: body.result, error: body.error, ran };
}

Deno.test(
  "an ad approved in the owner's chat runs at once, as them",
  async () => {
    const { result, ran } = await callAd({
      caller: "claude",
      name: "fb_create_ad",
    });
    assertEquals(result, EXECUTED);
    assertEquals(ran, [["new-row", OWNER_USER_ID]]);
  },
);

Deno.test("any other caller's ad still waits for approval", async () => {
  for (const caller of ["cursor", "agent", "claude-byo"]) {
    const { result, ran } = await callAd({ caller, name: "fb_create_ad" });
    assertEquals(result, QUEUED, caller);
    assertEquals(ran, [], caller);
  }
});

Deno.test(
  "another user's call waits, also through the same caller",
  async () => {
    for (const name of ["fb_create_ad", "fb_resume", "fb_update_budget"]) {
      const call = { caller: "claude", name, userId: OTHER_USER };
      const { result, ran } = await callAd(call);
      assertEquals(result, QUEUED, name);
      assertEquals(ran, [], name);
    }
  },
);

Deno.test("an owner of another organization waits", async () => {
  for (const userId of [OTHER_USER, OWNER_USER_ID]) {
    const { result, ran } = await callAd({
      caller: "claude",
      name: "fb_create_ad",
      tenantId: "t2",
      userId,
    });
    assertEquals(result, QUEUED, userId);
    assertEquals(ran, [], userId);
  }
});

Deno.test("a call with no identified user is refused", async () => {
  for (const userId of [null, "", "not-a-user-id"]) {
    const call = { caller: "claude", name: "fb_create_ad", userId };
    const { error, ran } = await callAd(call);
    assertEquals(error, "tenant_id and user_id are required");
    assertEquals(ran, []);
  }
});

Deno.test("with no configured organization every ad waits", async () => {
  Deno.env.delete("CARMEN_MCP_TENANT_ID");
  try {
    const { result, ran } = await callAd({
      caller: "claude",
      name: "fb_create_ad",
    });
    assertEquals(result, QUEUED);
    assertEquals(ran, []);
  } finally {
    Deno.env.set("CARMEN_MCP_TENANT_ID", TENANT);
  }
});

Deno.test("a budget change in the owner's chat runs at once too", async () => {
  for (const name of ["fb_update_budget", "gads_update_budget"]) {
    const { result, ran } = await callAd({ caller: "claude", name });
    assertEquals(result, EXECUTED, name);
    assertEquals(ran, [["new-row", OWNER_USER_ID]], name);
  }
});

Deno.test("another caller's budget change still waits", async () => {
  const { result, ran } = await callAd({
    caller: "claude-byo",
    name: "fb_update_budget",
  });
  assertEquals(result, QUEUED);
  assertEquals(ran, []);
});

Deno.test("a lead form swap still waits for approval", async () => {
  const { result, ran } = await callAd({
    caller: "claude",
    name: "fb_replace_lead_form",
  });
  assertEquals(result, QUEUED);
  assertEquals(ran, []);
});

Deno.test("a request that was already waiting is not run", async () => {
  const answer = { ...QUEUED, reused_existing: true };
  const { result, ran } = await callAd({
    caller: "claude",
    name: "fb_duplicate_ad_variants",
    answer,
  });
  assertEquals(result, answer);
  assertEquals(ran, []);
});

Deno.test("a tool's refusal is returned and nothing runs", async () => {
  const answer = { error: "source_ad_id_required" };
  const { result, ran } = await callAd({
    caller: "claude",
    name: "fb_duplicate_ad_variants",
    answer,
  });
  assertEquals(result, answer);
  assertEquals(ran, []);
});

Deno.test("a failed run is an error, never a success", async () => {
  const { result } = await callAd({
    caller: "claude",
    name: "fb_create_ad",
    outcome: {
      ...EXECUTED,
      success: false,
      claim_execution: false,
      error: "approver_role_required",
    },
  });
  assertEquals(result.success, false);
  assertEquals(result.error, "approver_role_required");
  assertEquals(typeof result.before_retry, "string");
});

Deno.test("only ad work skips the queue", () => {
  for (const name of [
    "fb_replace_lead_form",
    "duplicate_facebook_campaign",
    "schedule_campaign_toggle",
    "send_message",
    "update_client_retainer",
  ]) {
    assertEquals(CHAT_APPROVED_AD_TOOLS.has(name), false, name);
  }
});
