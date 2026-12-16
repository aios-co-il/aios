import { leadToolRoute } from "../../tool-execution/lead-tool-route.ts";
import {
  assert,
  assertEquals,
  assertObjectMatch,
  assertRejects,
} from "jsr:@std/assert@1";
import { executorClient } from "../executor-client.test-fixture.ts";
import { executeLeadTool } from "./dispatch.ts";

Deno.test(
  "lead creation retains agency lookup, override order, and result contract",
  async () => {
    const fixture = executorClient([
      { id: "agency" },
      { id: "lead", company_name: "Contact", status: "new" },
    ]);
    const args = {
      contact_name: "Contact",
      tenant_id: "forged",
      agency_id: "forged",
      status: "won",
      source: "web",
    };
    const result = await executeLeadTool(
      { name: "create_lead", args },
      fixture.context,
    );
    assertEquals(result, {
      lead_id: "lead",
      company_name: "Contact",
      status: "new",
    });
    assertEquals(
      fixture.calls.map((call) => [call.method, new URL(call.url).pathname]),
      [
        ["GET", "/rest/v1/agencies"],
        ["POST", "/rest/v1/leads"],
      ],
    );
    assertEquals(
      new URL(fixture.calls[0].url).searchParams.get("tenant_id"),
      "in.(t1,shared)",
    );
    assertEquals(fixture.calls[1].body, {
      contact_name: "Contact",
      tenant_id: "t1",
      agency_id: "agency",
      status: "new",
      source: "web",
      company_name: "Contact",
    });
  },
);

Deno.test(
  "lead listing hides not-relevant leads by default, keeps scope, limit default and status filter",
  async () => {
    const lead = {
      id: "lead",
      company_name: "Existing",
      contact_name: null,
      phone: null,
      status: "new",
      response_status: null,
      follow_up_date: null,
      source: "web",
      created_at: "2026-01-01T00:00:00Z",
    };
    const fixture = executorClient([
      [{ status_key: "custom_1", label: " לא רלוונטי " }],
      [lead],
    ]);
    assertEquals(
      await executeLeadTool(
        { name: "list_leads", args: { status: "new" } },
        fixture.context,
      ),
      {
        count: 1,
        leads: [lead],
        hidden_response_statuses: ["not_relevant", "custom_1"],
      },
    );
    const statuses = new URL(fixture.calls[0].url);
    assertEquals(statuses.pathname, "/rest/v1/lead_statuses");
    assertEquals(statuses.searchParams.get("tenant_id"), "in.(t1,shared)");
    const query = new URL(fixture.calls[1].url).searchParams;
    assertEquals(query.get("tenant_id"), "in.(t1,shared)");
    assertEquals(query.get("status"), "eq.new");
    assertEquals(query.get("limit"), "20");
    assertEquals(query.get("order"), "created_at.desc");
    assertEquals(
      query.get("or"),
      '(response_status.is.null,response_status.not.in.("not_relevant","custom_1"))',
    );
  },
);

Deno.test(
  "lead listing shows not-relevant leads when asked, and filters today's follow-ups",
  async () => {
    const fixture = executorClient([[]]);
    await executeLeadTool(
      {
        name: "list_leads",
        args: { include_not_relevant: true, follow_up: "today", limit: 500 },
      },
      fixture.context,
    );

    assertEquals(fixture.calls.length, 1);
    const query = new URL(fixture.calls[0].url).searchParams;
    assertEquals(query.get("or"), null);
    assertEquals(query.get("limit"), "100");
    assert(/^eq\.\d{4}-\d{2}-\d{2}$/.test(query.get("follow_up_date") ?? ""));
  },
);

Deno.test(
  "lead update preserves explicit nulls, omissions, and tenant filters",
  async () => {
    const fixture = executorClient([
      { id: "lead", company_name: "Existing", status: "new" },
    ]);
    const row = await executeLeadTool(
      {
        name: "update_lead",
        args: {
          lead_id: "lead",
          company_name: "",
          contact_name: null,
          notes: null,
        },
      },
      fixture.context,
    );
    assertEquals(row, { id: "lead", company_name: "Existing", status: "new" });
    assertEquals(fixture.calls[0].body, { contact_name: null, notes: null });
    const query = new URL(fixture.calls[0].url).searchParams;
    assertEquals(query.get("id"), "eq.lead");
    assertEquals(query.get("tenant_id"), "in.(t1,shared)");
  },
);

Deno.test(
  "lead update route accepts free-text source and distinguishes empty string from omission",
  async (t) => {
    for (const { label, args, expectedBody } of [
      {
        label: "preserves free-text source values",
        args: { lead_id: "lead", source: "FB" },
        expectedBody: { source: "FB" },
      },
      {
        label: "preserves explicit empty string source",
        args: { lead_id: "lead", source: "" },
        expectedBody: { source: "" },
      },
      {
        label: "omits source when not provided",
        args: { lead_id: "lead", notes: "Checked" },
        expectedBody: { notes: "Checked" },
      },
    ]) {
      await t.step(label, async () => {
        const fixture = executorClient([
          { id: "lead", company_name: "Existing", status: "new" },
        ]);

        const row = await leadToolRoute(args, {
          ...fixture.context,
          name: "update_lead",
        });

        assertEquals(row, {
          id: "lead",
          company_name: "Existing",
          status: "new",
        });
        assertEquals(fixture.calls[0].body, expectedBody);
        const query = new URL(fixture.calls[0].url).searchParams;
        assertEquals(query.get("id"), "eq.lead");
        assertEquals(query.get("tenant_id"), "in.(t1,shared)");
      });
    }
  },
);

Deno.test("lead writes propagate provider errors", async () => {
  const fixture = executorClient(
    [{ message: "write denied", code: "42501" }],
    403,
  );
  let caught: unknown;
  try {
    await executeLeadTool(
      { name: "update_lead_status", args: { lead_id: "lead", status: "won" } },
      fixture.context,
    );
  } catch (error) {
    caught = error;
  }
  assert(caught !== null && typeof caught === "object");
  assertObjectMatch(caught, { message: "write denied", code: "42501" });
});

Deno.test(
  "lead status update rejects omitted, malformed, or blank status before database work",
  async (t) => {
    for (const { label, args } of [
      { label: "omitted status", args: { lead_id: "lead" } },
      { label: "null status", args: { lead_id: "lead", status: null } },
      { label: "object status", args: { lead_id: "lead", status: {} } },
      { label: "blank status", args: { lead_id: "lead", status: "   " } },
    ]) {
      await t.step(`rejects ${label}`, async () => {
        const fixture = executorClient([]);

        await assertRejects(
          () =>
            executeLeadTool(
              {
                name: "update_lead_status",
                args: args as { lead_id: string; status: string },
              },
              fixture.context,
            ),
          Error,
          "status is required",
        );

        assertEquals(fixture.calls.length, 0);
      });
    }
  },
);

Deno.test(
  "lead updates preserve nullable actor attribution and tenant scope",
  async (t) => {
    const user = "22222222-2222-4222-8222-222222222222";
    const otherActor = "33333333-3333-4333-8333-333333333333";
    for (const { userId, actorUserId, expectedActor } of [
      {
        userId: user,
        actorUserId: user,
        expectedActor: "22222222-2222-4222-8222-222222222222",
      },
      { userId: null, actorUserId: null, expectedActor: null },
      { userId: "system", actorUserId: null, expectedActor: null },
      {
        userId: user,
        actorUserId: otherActor,
        expectedActor: "33333333-3333-4333-8333-333333333333",
      },
      { userId: user, actorUserId: null, expectedActor: null },
    ]) {
      await t.step(
        `records an update for ${userId ?? "a null user"} attributed to ${actorUserId}`,
        async () => {
          const fixture = executorClient(
            [{ id: "lead" }, { id: "update" }],
            200,
            { userId, actorUserId },
          );
          const result = await leadToolRoute(
            { lead_id: "lead", content: "Progress" },
            { ...fixture.context, name: "add_lead_update" },
          );
          assertEquals(result, { update_id: "update" });
          assertEquals(
            fixture.calls.map((call) => call.method),
            ["GET", "POST"],
          );
          assertEquals(
            new URL(fixture.calls[0].url).searchParams.get("tenant_id"),
            "in.(t1,shared)",
          );
          assertEquals(fixture.calls[1].body, {
            lead_id: "lead",
            user_id: expectedActor,
            content: "Progress",
          });
        },
      );
    }
  },
);
